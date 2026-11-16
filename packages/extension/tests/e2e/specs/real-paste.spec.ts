// Real-paste E2E demo — exercises HomeTown Clipboard via genuine
// system-clipboard writes + simulated Ctrl+V, so we see what an actual
// user would see: the textarea fills (or doesn't), the modal blocks
// insertion via event.preventDefault, and each modal choice plus the
// Trust-this-domain path resolve to the correct final textarea state.
//
// Distinct from clipboard-sanitizer.spec.ts (which dispatches synthetic
// ClipboardEvents and so cannot exercise the browser's native paste
// insertion). This file is the source of truth for "did the textarea
// actually fill the way a user expects."

import { test, expect } from '../fixtures/extension-fixture'
import type { Page } from '@playwright/test'

const SECRET = 'My anthropic key is sk-ant-' + 'a'.repeat(95) + ' please review'

// Real paste: focus the input (gives user-activation for clipboard
// permission), seed the OS clipboard, then send Ctrl+V so the browser's
// native paste handler fires. Our content script's paste listener sees
// the real ClipboardEvent with populated clipboardData.
async function realPaste(page: Page, text: string): Promise<void> {
  const target = page.locator('#prompt')
  await target.click()
  await page.evaluate((t) => navigator.clipboard.writeText(t), text)
  await page.keyboard.press('ControlOrMeta+V')
}

test.describe('Real paste flow (system clipboard + Ctrl+V)', () => {
  test.beforeEach(async ({ context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  })

  test('benign paste fills the textarea silently (no modal)', async ({
    ext
  }) => {
    const page = await ext.openTestPage()
    await page.waitForTimeout(150)

    await realPaste(page, 'hello, this is a benign sentence with no secrets')

    // No modal appears at any point.
    await expect(
      page.getByRole('button', { name: 'Paste anyway' })
    ).toHaveCount(0)
    // Textarea filled with the real pasted text.
    await expect(page.locator('#prompt')).toHaveValue(
      'hello, this is a benign sentence with no secrets'
    )
  })

  test('high-risk paste blocks insertion until the user decides', async ({
    ext
  }) => {
    const page = await ext.openTestPage()
    await page.waitForTimeout(150)

    await realPaste(page, SECRET)

    // Modal is up; textarea is still empty because content.ts called
    // event.preventDefault() on the real paste.
    await expect(
      page.getByRole('button', { name: 'Paste anyway' })
    ).toBeVisible()
    await expect(page.locator('#prompt')).toHaveValue('')
  })

  test('Paste anyway → raw secret lands in the textarea', async ({ ext }) => {
    const page = await ext.openTestPage()
    await page.waitForTimeout(150)

    await realPaste(page, SECRET)
    await page.getByRole('button', { name: 'Paste anyway' }).click()

    const value = await page.locator('#prompt').inputValue()
    expect(value).toContain('sk-ant-')
    expect(value).toContain('My anthropic key is')
  })

  test('Remove sensitive data → redacted token lands in the textarea', async ({
    ext
  }) => {
    const page = await ext.openTestPage()
    await page.waitForTimeout(150)

    await realPaste(page, SECRET)
    await page
      .getByRole('button', { name: 'Remove sensitive data & paste' })
      .click()

    const value = await page.locator('#prompt').inputValue()
    expect(value).toContain('[REDACTED_ANTHROPIC_KEY]') // literal: Playwright can't resolve core's source condition
    expect(value).not.toContain('sk-ant-')
    // Surrounding prose preserved.
    expect(value).toContain('My anthropic key is')
    expect(value).toContain('please review')
  })

  test('Enter on the open modal → raw paste (matches focused primary)', async ({
    ext
  }) => {
    const page = await ext.openTestPage()
    await page.waitForTimeout(150)

    await realPaste(page, SECRET)
    await expect(page.getByRole('button', { name: 'Paste anyway' })).toBeVisible()
    await page.keyboard.press('Enter')

    const value = await page.locator('#prompt').inputValue()
    expect(value).toContain('sk-ant-')
  })

  test('Escape on the open modal → raw paste (escape hatch matches default)', async ({
    ext
  }) => {
    const page = await ext.openTestPage()
    await page.waitForTimeout(150)

    await realPaste(page, SECRET)
    await expect(page.getByRole('button', { name: 'Paste anyway' })).toBeVisible()
    await page.keyboard.press('Escape')

    const value = await page.locator('#prompt').inputValue()
    expect(value).toContain('sk-ant-')
  })

  test('Trust this domain → raw paste now, silent real pastes after', async ({
    ext
  }) => {
    const page = await ext.openTestPage()
    await page.waitForTimeout(150)

    // First paste: modal up, click Trust this domain.
    await realPaste(page, SECRET)
    const hostname = await page.evaluate(() => location.hostname)
    await page
      .getByRole('button', { name: new RegExp(`Trust ${hostname}`) })
      .click()

    // Modal closed; raw secret landed in the textarea.
    await expect(
      page.getByRole('button', { name: 'Paste anyway' })
    ).toHaveCount(0)
    const firstValue = await page.locator('#prompt').inputValue()
    expect(firstValue).toContain('sk-ant-')

    // Now open a fresh tab on the same origin and paste the secret again
    // via the real clipboard path. Modal must NOT appear and the
    // textarea must fill with the raw secret (host is trusted).
    const page2 = await ext.openTestPage()
    await page2.waitForTimeout(200)
    await realPaste(page2, SECRET)

    await expect(
      page2.getByRole('button', { name: 'Paste anyway' })
    ).toHaveCount(0)
    const secondValue = await page2.locator('#prompt').inputValue()
    expect(secondValue).toContain('sk-ant-')
  })
})
