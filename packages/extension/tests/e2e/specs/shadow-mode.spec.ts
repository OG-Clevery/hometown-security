import { test, expect } from '../fixtures/extension-fixture'
import type { Page } from '@playwright/test'

const SECRET = 'leak me: sk-ant-' + 'a'.repeat(95)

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

test.describe('Shadow Mode (first 48 hours)', () => {
  test('fresh install shows Learning Mode banner with zero events', async ({
    ext
  }) => {
    const popup = await ext.openPopup()
    await expect(popup.getByRole('heading', { name: 'Learning Mode' })).toBeVisible()
    await expect(popup.locator('#near-miss-count')).toHaveText('0')
    await expect(
      popup.getByRole('button', { name: 'Enable Active Protection Now' })
    ).toBeVisible()
    await expect(popup.locator('#status')).toHaveText('Learning')
  })

  test('high-risk paste during shadow mode is silently allowed', async ({
    ext
  }) => {
    const page = await ext.openTestPage()
    // Settle initial async config load in the content script.
    await page.waitForTimeout(150)

    await dispatchPaste(page, SECRET)

    // No modal should appear.
    await expect(page.getByRole('button', { name: 'Sanitize & Paste' })).toHaveCount(0)
  })

  test('near-miss counter increments and the popup shows the count', async ({
    ext
  }) => {
    const page = await ext.openTestPage()
    await page.waitForTimeout(150)

    await dispatchPaste(page, SECRET)
    await dispatchPaste(page, SECRET)
    await dispatchPaste(page, SECRET)

    // Give async storage writes a moment to commit.
    await page.waitForTimeout(200)

    const popup = await ext.openPopup()
    await expect(popup.locator('#near-miss-count')).toHaveText('3')
  })

  test('Enable Active Protection Now flips out of shadow mode', async ({
    ext
  }) => {
    const popup = await ext.openPopup()
    await popup.getByRole('button', { name: 'Enable Active Protection Now' }).click()

    // Learning banner disappears, status changes from "Learning" to "Active".
    await expect(popup.getByRole('heading', { name: 'Learning Mode' })).toBeHidden()
    await expect(popup.locator('#status')).toHaveText('Active')

    // On a fresh tab, high-risk paste now triggers the modal.
    const page = await ext.openTestPage()
    await page.waitForTimeout(150)
    await dispatchPaste(page, SECRET)
    await expect(page.getByRole('button', { name: 'Sanitize & Paste' })).toBeVisible()
  })

  test('after backdating installedAt past 48h, modal fires on high-risk paste', async ({
    ext
  }) => {
    await ext.deactivateShadowMode()
    const popup = await ext.openPopup()
    await expect(popup.getByRole('heading', { name: 'Learning Mode' })).toBeHidden()

    const page = await ext.openTestPage()
    await page.waitForTimeout(150)
    await dispatchPaste(page, SECRET)
    await expect(page.getByRole('button', { name: 'Sanitize & Paste' })).toBeVisible()
  })
})
