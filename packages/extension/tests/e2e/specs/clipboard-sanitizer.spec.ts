import { test, expect } from '../fixtures/extension-fixture'
import type { Page } from '@playwright/test'

async function dispatchPaste(page: Page, text: string) {
  await page.evaluate((t) => {
    const target = document.getElementById('prompt') as HTMLTextAreaElement
    target.focus()
    const dt = new DataTransfer()
    dt.setData('text/plain', t)
    const ev = new ClipboardEvent('paste', {
      clipboardData: dt,
      bubbles: true,
      cancelable: true
    })
    target.dispatchEvent(ev)
  }, text)
}

function modalButton(page: Page, name: string) {
  return page.getByRole('button', { name })
}

const SECRET = 'My anthropic key is sk-ant-' + 'a'.repeat(95) + ' please review'

test.describe('Modal UX', () => {
  test('low-risk paste is allowed through without a modal', async ({ ext }) => {
    const page = await ext.openTestPage()
    await page.waitForTimeout(150)
    await dispatchPaste(page, 'hello world, this is a benign sentence with no secrets')
    await expect(modalButton(page, 'Remove sensitive data & paste')).toHaveCount(0)
    const value = await page.locator('#prompt').inputValue()
    // Synthetic dispatched paste does not insert; on real paste the browser
    // would. We only assert the modal didn't appear.
    expect(value).toBe('')
  })

  test('high-risk paste shows the modal with preview, tip, and both buttons', async ({
    ext
  }) => {
    const page = await ext.openTestPage()
    await page.waitForTimeout(150)
    await dispatchPaste(page, SECRET)

    await expect(modalButton(page, 'Paste anyway')).toBeVisible()
    await expect(modalButton(page, 'Remove sensitive data & paste')).toBeVisible()
    // Tip text
    await expect(
      page.getByText(/Paste as-is, or remove sensitive data first/i)
    ).toBeVisible()
    // Preview block: kind + masked token
    await expect(page.getByText('Anthropic API key', { exact: false })).toBeVisible()
    await expect(page.locator('.preview-token')).toContainText('•')
    await expect(page.locator('.preview-token')).not.toContainText(
      'a'.repeat(20)
    )
  })

  test('Paste anyway is the primary focused button (low-friction default)', async ({
    ext
  }) => {
    const page = await ext.openTestPage()
    await page.waitForTimeout(150)
    await dispatchPaste(page, SECRET)
    await expect(modalButton(page, 'Paste anyway')).toBeFocused()
  })

  test('Remove sensitive data & paste redacts the secret into the textarea', async ({
    ext
  }) => {
    const page = await ext.openTestPage()
    await page.waitForTimeout(150)
    await dispatchPaste(page, SECRET)
    await modalButton(page, 'Remove sensitive data & paste').click()

    const value = await page.locator('#prompt').inputValue()
    expect(value).toContain('[REDACTED_ANTHROPIC_KEY]') // literal: Playwright can't resolve core's source condition
    expect(value).not.toContain('sk-ant-')
  })

  test('Paste anyway inserts the raw secret', async ({ ext }) => {
    const page = await ext.openTestPage()
    await page.waitForTimeout(150)
    await dispatchPaste(page, SECRET)
    await modalButton(page, 'Paste anyway').click()

    const value = await page.locator('#prompt').inputValue()
    expect(value).toContain('sk-ant-')
  })

  test('Enter triggers Paste anyway (primary action)', async ({ ext }) => {
    const page = await ext.openTestPage()
    await page.waitForTimeout(150)
    await dispatchPaste(page, SECRET)
    await expect(modalButton(page, 'Paste anyway')).toBeVisible()

    await page.keyboard.press('Enter')

    await expect(modalButton(page, 'Paste anyway')).toHaveCount(0)
    const value = await page.locator('#prompt').inputValue()
    expect(value).toContain('sk-ant-')
  })

  test('Escape also triggers Paste anyway (escape hatch matches default)', async ({
    ext
  }) => {
    const page = await ext.openTestPage()
    await page.waitForTimeout(150)
    await dispatchPaste(page, SECRET)
    await expect(modalButton(page, 'Paste anyway')).toBeVisible()

    await page.keyboard.press('Escape')

    await expect(modalButton(page, 'Paste anyway')).toHaveCount(0)
    const value = await page.locator('#prompt').inputValue()
    expect(value).toContain('sk-ant-')
  })
})
