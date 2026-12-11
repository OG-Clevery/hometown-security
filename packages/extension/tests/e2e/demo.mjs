#!/usr/bin/env node
// Headed UX walkthrough. Launches Chromium with the unpacked dist, then drives
// the extension through every meaningful state with on-screen narration.
//
// Run from packages/extension/:
//   pnpm build && node tests/e2e/demo.mjs

import { chromium } from '@playwright/test'
import fs from 'node:fs/promises'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SRC_EXT = path.resolve(__dirname, '..', '..', 'dist')
const TEST_EXT = path.resolve(__dirname, '.test-extension')
const FIXTURES = path.resolve(__dirname, 'fixtures')

const SECRET = 'Here is the API key: sk-ant-' + 'a'.repeat(91) + 'WXYZ — please review'

async function startServer() {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const file = url.pathname === '/' ? '/test-page.html' : url.pathname
    try {
      const body = await fs.readFile(path.join(FIXTURES, file))
      res.setHeader('Content-Type', 'text/html')
      res.end(body)
    } catch {
      res.statusCode = 404
      res.end('not found')
    }
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const addr = server.address()
  return {
    url: `http://localhost:${addr.port}`,
    close: () => new Promise((r) => server.close(() => r()))
  }
}

async function prepareExt(origin) {
  await fs.rm(TEST_EXT, { recursive: true, force: true })
  await fs.cp(SRC_EXT, TEST_EXT, { recursive: true })
  const manifestPath = path.join(TEST_EXT, 'manifest.json')
  const m = JSON.parse(await fs.readFile(manifestPath, 'utf8'))
  m.content_scripts[0].matches.push(`${origin}/*`)
  m.web_accessible_resources[0].matches.push(`${origin}/*`)
  await fs.writeFile(manifestPath, JSON.stringify(m, null, 2))
}

async function banner(page, title, subtitle) {
  await page.evaluate(
    ({ title, subtitle }) => {
      let el = document.getElementById('demo-banner')
      if (!el) {
        el = document.createElement('div')
        el.id = 'demo-banner'
        el.style.cssText =
          'position:fixed;top:0;left:0;right:0;z-index:99999;padding:16px 24px;' +
          'background:#2a6df4;color:#fff;font:600 14px system-ui;' +
          'box-shadow:0 4px 16px rgba(0,0,0,0.4)'
        document.body.appendChild(el)
      }
      el.innerHTML = `<div>${title}</div><div style="font-weight:400;opacity:0.85;margin-top:4px;font-size:12px">${subtitle}</div>`
    },
    { title, subtitle }
  )
}

async function dispatchPaste(page, text) {
  await page.evaluate((t) => {
    const target = document.getElementById('prompt')
    target.focus()
    const dt = new DataTransfer()
    dt.setData('text/plain', t)
    target.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })
    )
  }, text)
}

async function _patchConfig(context, extensionId, patch) {
  const page = await context.newPage()
  await page.goto(`chrome-extension://${extensionId}/src/popup/index.html`)
  await page.evaluate(async (p) => {
    const existing = (await chrome.storage.local.get('config')).config ?? {}
    await chrome.storage.local.set({ config: { ...existing, ...p } })
  }, patch)
  await page.close()
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function main() {
  const srv = await startServer()
  await prepareExt(srv.url)

  const userDataDir = path.resolve(__dirname, '.demo-user-data')
  await fs.rm(userDataDir, { recursive: true, force: true })

  const ctx = await chromium.launchPersistentContext(userDataDir, {
    headless: false,
    channel: 'chromium',
    viewport: { width: 1100, height: 760 },
    args: [
      `--disable-extensions-except=${TEST_EXT}`,
      `--load-extension=${TEST_EXT}`,
      '--no-first-run',
      '--no-default-browser-check'
    ]
  })

  let worker = ctx.serviceWorkers()[0]
  if (!worker) worker = await ctx.waitForEvent('serviceworker', { timeout: 10_000 })
  const extensionId = new URL(worker.url()).host
  const popupUrl = `chrome-extension://${extensionId}/src/popup/index.html`

  // ── Scene 1: fresh-install popup (Shadow Mode) ────────────────────────────
  console.log('▶ Scene 1: Fresh install — popup shows Learning Mode')
  let popup = await ctx.newPage()
  await popup.goto(popupUrl)
  await sleep(3500)

  // ── Scene 2: paste during shadow mode is silent, counter ticks ────────────
  console.log('▶ Scene 2: Paste during Shadow Mode — silent allow, counter increments')
  await popup.close()
  let page = await ctx.newPage()
  await page.goto(`${srv.url}/test-page.html`)
  await sleep(500)
  await banner(page, 'Shadow Mode is active', 'Pasting a secret right now should NOT prompt; the counter ticks up silently.')
  await sleep(2500)
  await dispatchPaste(page, SECRET)
  await sleep(500)
  await dispatchPaste(page, SECRET)
  await sleep(500)
  await dispatchPaste(page, SECRET)
  await sleep(1500)

  // Re-open popup so user sees the counter
  popup = await ctx.newPage()
  await popup.goto(popupUrl)
  console.log('   → popup shows 3 near-miss events')
  await sleep(3500)

  // ── Scene 3: "Enable Active Protection Now" deactivates shadow mode ────────
  console.log('▶ Scene 3: Click "Enable Active Protection Now"')
  await popup.getByRole('button', { name: 'Enable Active Protection Now' }).click()
  await sleep(2500)
  await popup.close()

  // ── Scene 4: high-risk paste now shows modal with preview + JIT tip ────────
  console.log('▶ Scene 4: High-risk paste now triggers the modal')
  await page.close()
  page = await ctx.newPage()
  await page.goto(`${srv.url}/test-page.html`)
  await sleep(500)
  await banner(page, 'Active Protection on', 'Pasting the same secret now opens the Sieve modal with a redacted preview.')
  await sleep(2500)
  await dispatchPaste(page, SECRET)
  await sleep(4500)

  // ── Scene 5: Sanitize & Paste (Enter / primary) ───────────────────────────
  console.log('▶ Scene 5: Press Enter → Sanitize & Paste')
  await page.keyboard.press('Enter')
  await sleep(500)
  await banner(page, 'Sanitize & Paste', 'The secret is replaced with [REDACTED_API_KEY] — the rest of the text is preserved.')
  await sleep(4500)

  // Clear and demo "Allow Once"
  await page.evaluate(() => {
    document.getElementById('prompt').value = ''
    document.getElementById('out').textContent = ''
  })

  // ── Scene 6: Allow Once (Escape / secondary) ──────────────────────────────
  console.log('▶ Scene 6: Allow Once via Escape')
  await banner(page, 'Allow Once', 'Sometimes the secret is the whole point of the message. Escape (or the button) pastes it raw.')
  await sleep(3000)
  await dispatchPaste(page, SECRET)
  await sleep(2000)
  await page.keyboard.press('Escape')
  await sleep(3500)

  await page.evaluate(() => {
    document.getElementById('prompt').value = ''
    document.getElementById('out').textContent = ''
  })

  // ── Scene 7: Trust the domain ─────────────────────────────────────────────
  console.log('▶ Scene 7: Trust this domain')
  await banner(page, 'Trust this domain', 'Power users who paste lots of secrets into one site can opt the modal out for that host.')
  await sleep(3000)
  await dispatchPaste(page, SECRET)
  await sleep(2000)
  const hostname = await page.evaluate(() => location.hostname)
  await page.getByRole('button', { name: new RegExp(`Trust ${hostname}`) }).click()
  await sleep(3000)

  // ── Scene 8: Subsequent paste on trusted domain — silent ──────────────────
  console.log('▶ Scene 8: Future pastes on this host are silent')
  await page.evaluate(() => {
    document.getElementById('prompt').value = ''
    document.getElementById('out').textContent = ''
  })
  await banner(page, 'Domain trusted', 'Pasting the same secret again — no modal, just the raw text.')
  await sleep(2500)
  await dispatchPaste(page, SECRET)
  await sleep(3000)

  // ── Scene 9: popup shows the trusted entry, demo × removal ────────────────
  console.log('▶ Scene 9: Popup shows Trusted domain with × removal')
  popup = await ctx.newPage()
  await popup.goto(popupUrl)
  await sleep(3000)
  await popup.getByRole('button', { name: `Remove ${hostname}` }).click()
  await sleep(2500)

  // ── Scene 10: Toggle off — extension paused ───────────────────────────────
  console.log('▶ Scene 10: Toggle off — extension paused')
  await popup.locator('.slider').click()
  await sleep(2500)
  await popup.close()

  console.log()
  console.log('All scenarios complete. Browser stays open for 15s — close it any time.')
  await sleep(15000)

  await ctx.close()
  await srv.close()
  await fs.rm(userDataDir, { recursive: true, force: true })
  // Suppress the additional cleanup of TEST_EXT so re-runs are faster.
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
