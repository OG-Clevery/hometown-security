import { test, expect } from '../fixtures/extension-fixture'

test.describe('Popup', () => {
  test('fresh install: shows the Secure My Workspace toggle (enabled by default)', async ({
    ext
  }) => {
    const page = await ext.openPopup()

    await expect(page.getByRole('heading', { name: 'HomeTown Security' })).toBeVisible()
    await expect(page.getByText('Secure My Workspace')).toBeVisible()

    const toggle = page.locator('#enabled-toggle')
    await expect(toggle).toBeChecked()
    await expect(page.locator('#toggle-sub')).toHaveText('Active on protected domains')
    // Fresh install starts in shadow mode, so status reads "Learning".
    await expect(page.locator('#status')).toHaveText('Learning')
  })

  test('after shadow mode ends: status shows "Active"', async ({ ext }) => {
    await ext.deactivateShadowMode()
    const page = await ext.openPopup()
    await expect(page.locator('#status')).toHaveText('Active')
  })

  test('toggle off updates the status text to Paused', async ({ ext }) => {
    await ext.deactivateShadowMode()
    const page = await ext.openPopup()

    await page.locator('.slider').click()
    await expect(page.locator('#enabled-toggle')).not.toBeChecked()
    await expect(page.locator('#toggle-sub')).toHaveText('Paused — no monitoring')
    await expect(page.locator('#status')).toHaveText('Paused')
  })

  test('anomaly section is hidden when no anomaly is stored', async ({ ext }) => {
    const page = await ext.openPopup()
    await expect(page.locator('#anomaly-section')).toBeHidden()
  })

  test('trusted-domains section is hidden when list is empty', async ({ ext }) => {
    const page = await ext.openPopup()
    await expect(page.locator('#trusted-section')).toBeHidden()
  })
})
