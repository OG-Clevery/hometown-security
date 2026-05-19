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

test.describe('Modal UX (post-shadow-mode)', () => {
  test.beforeEach(async ({ ext }) => {
    await ext.deactivateShadowMode()
  })

  test('low-risk paste is allowed through without a modal', async ({ ext }) => {
    const page = await ext.openTestPage()
    await dispatchPaste(page, 'hello world, this is a benign sentence with no secrets')
    await expect(modalButton(page, 'Sanitize & Paste')).toHaveCount(0)
    const value = await page.locator('#prompt').inputValue()
    // Synthetic dispatched paste does not insert; on real paste the browser
    // would. We only assert the modal didn't appear.
    expect(value).toBe('')
  })

  test('high-risk paste shows the modal with preview, JIT tip, and both buttons', async ({
    ext
  }) => {
    const page = await ext.openTestPage()
    await dispatchPaste(page, SECRET)

    await expect(modalButton(page, 'Sanitize & Paste')).toBeVisible()
    await expect(modalButton(page, 'Allow Once')).toBeVisible()
    // JIT tip
    await expect(
      page.getByText(/Pasting credentials.*AI chats can leak them/i)
    ).toBeVisible()
    // Preview block: kind + masked token
    await expect(page.getByText('Anthropic API key', { exact: false })).toBeVisible()
    await expect(page.locator('.preview-token')).toContainText('•')
    await expect(page.locator('.preview-token')).not.toContainText(
      'a'.repeat(20)
    )
  })

  test('Sanitize & Paste is the primary focused button', async ({ ext }) => {
    const page = await ext.openTestPage()
    await dispatchPaste(page, SECRET)
    await expect(modalButton(page, 'Sanitize & Paste')).toBeFocused()
  })

  test('Sanitize & Paste redacts the secret into the textarea', async ({
    ext
  }) => {
    const page = await ext.openTestPage()
    await dispatchPaste(page, SECRET)
    await modalButton(page, 'Sanitize & Paste').click()

    const value = await page.locator('#prompt').inputValue()
    expect(value).toContain('[REDACTED_API_KEY]')
    expect(value).not.toContain('sk-ant-')
  })

  test('Allow Once inserts the raw secret', async ({ ext }) => {
    const page = await ext.openTestPage()
    await dispatchPaste(page, SECRET)
    await modalButton(page, 'Allow Once').click()

    const value = await page.locator('#prompt').inputValue()
    expect(value).toContain('sk-ant-')
  })

  test('Enter triggers sanitize (primary action)', async ({ ext }) => {
    const page = await ext.openTestPage()
    await dispatchPaste(page, SECRET)
    await expect(modalButton(page, 'Sanitize & Paste')).toBeVisible()

    await page.keyboard.press('Enter')

    await expect(modalButton(page, 'Sanitize & Paste')).toHaveCount(0)
    const value = await page.locator('#prompt').inputValue()
    expect(value).toContain('[REDACTED_API_KEY]')
    expect(value).not.toContain('sk-ant-')
  })

  test('Escape triggers allow once (secondary action)', async ({ ext }) => {
    const page = await ext.openTestPage()
    await dispatchPaste(page, SECRET)
    await expect(modalButton(page, 'Sanitize & Paste')).toBeVisible()

    await page.keyboard.press('Escape')

    await expect(modalButton(page, 'Sanitize & Paste')).toHaveCount(0)
    const value = await page.locator('#prompt').inputValue()
    expect(value).toContain('sk-ant-')
  })
})
