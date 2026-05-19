import { defineConfig } from '@playwright/test'

// Chrome extensions require a headed browser (or `--headless=new`).
// We default to the new headless mode; flip HEADED=1 to debug visually.
export default defineConfig({
  testDir: './tests/e2e/specs',
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  timeout: 30_000,
  expect: { timeout: 5_000 },
  use: {
    actionTimeout: 5_000,
    trace: 'retain-on-failure'
  }
})
