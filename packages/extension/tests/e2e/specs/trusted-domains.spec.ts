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

test.describe('Trusted Domains', () => {
  test.beforeEach(async ({ ext }) => {
    await ext.deactivateShadowMode()
  })

  test('Trust link in modal advertises the current hostname', async ({ ext }) => {
    const page = await ext.openTestPage()
    await page.waitForTimeout(150)
    await dispatchPaste(page, SECRET)

    const hostname = await page.evaluate(() => location.hostname)
    await expect(
      page.getByRole('button', { name: new RegExp(`Trust ${hostname}`) })
    ).toBeVisible()
  })

  test('Trust adds the hostname, pastes raw, and silences subsequent pastes', async ({
    ext
  }) => {
    const page = await ext.openTestPage()
    await page.waitForTimeout(150)
    await dispatchPaste(page, SECRET)

    const hostname = await page.evaluate(() => location.hostname)
    await page.getByRole('button', { name: new RegExp(`Trust ${hostname}`) }).click()

    // Modal closes, raw text inserted.
    await expect(page.getByRole('button', { name: 'Sanitize & Paste' })).toHaveCount(0)
    const value = await page.locator('#prompt').inputValue()
    expect(value).toContain('sk-ant-')

    // Storage now contains the trusted hostname.
    const cfg = await ext.readConfig()
    expect(cfg.trustedDomains).toContain(hostname)

    // Open a fresh page on the same origin: paste is silently allowed (no modal).
    const page2 = await ext.openTestPage()
    await page2.waitForTimeout(200)
    await dispatchPaste(page2, SECRET)
    await expect(page2.getByRole('button', { name: 'Sanitize & Paste' })).toHaveCount(0)
  })

  test('Popup lists trusted domains and × removes one', async ({ ext }) => {
    const hostname = '127.0.0.1' // a synthetic entry we add directly
    await ext.patchConfig({ trustedDomains: ['claude.ai', hostname] })

    const popup = await ext.openPopup()
    const list = popup.locator('#trusted-list li')
    await expect(list).toHaveCount(2)
    await expect(list.filter({ hasText: 'claude.ai' })).toBeVisible()
    await expect(list.filter({ hasText: hostname })).toBeVisible()

    // Remove claude.ai
    await popup
      .getByRole('button', { name: 'Remove claude.ai' })
      .click()

    await expect(popup.locator('#trusted-list li')).toHaveCount(1)
    const cfg = await ext.readConfig()
    expect(cfg.trustedDomains).toEqual([hostname])
  })

  test('Removing the only trusted domain hides the section', async ({ ext }) => {
    await ext.patchConfig({ trustedDomains: ['claude.ai'] })
    const popup = await ext.openPopup()
    await expect(popup.locator('#trusted-section')).toBeVisible()

    await popup.getByRole('button', { name: 'Remove claude.ai' }).click()

    await expect(popup.locator('#trusted-section')).toBeHidden()
  })
})
