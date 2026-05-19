import { test as base, chromium, type BrowserContext, type Page, type Worker } from '@playwright/test'
import fs from 'node:fs/promises'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const SRC_EXT = path.resolve(__dirname, '..', '..', '..', 'dist')
const TEST_EXT_ROOT = path.resolve(__dirname, '..', '.test-extension')

export type ConfigPatch = {
  enabled?: boolean
  scoreThreshold?: number
  installedAt?: number
  nearMissCount?: number
  trustedDomains?: string[]
}

export type ExtHelpers = {
  /** Patch chrome.storage.local config from an extension-context page. */
  patchConfig(patch: ConfigPatch): Promise<void>
  /** Read the current config from storage. */
  readConfig(): Promise<Record<string, unknown>>
  /** Open the popup as a real page and return it. */
  openPopup(): Promise<Page>
  /** Open the harness test page (content script runs on it). */
  openTestPage(): Promise<Page>
  /** Convenience: backdate installedAt so Shadow Mode is no longer active. */
  deactivateShadowMode(): Promise<void>
}

type Fixtures = {
  context: BrowserContext
  extensionId: string
  serverUrl: string
  testPageUrl: string
  ext: ExtHelpers
}

async function prepareTestExtension(matchOrigin: string): Promise<string> {
  await fs.rm(TEST_EXT_ROOT, { recursive: true, force: true })
  await fs.cp(SRC_EXT, TEST_EXT_ROOT, { recursive: true })

  const manifestPath = path.join(TEST_EXT_ROOT, 'manifest.json')
  const raw = await fs.readFile(manifestPath, 'utf8')
  const manifest = JSON.parse(raw) as {
    content_scripts: { matches: string[]; js: string[]; run_at?: string }[]
    web_accessible_resources: { matches: string[]; resources: string[] }[]
  }

  // The first content_scripts entry is the Clipboard Sieve (AI domains).
  // Add the test origin so the content script runs on our local test page.
  const localMatch = `${matchOrigin}/*`
  if (!manifest.content_scripts[0].matches.includes(localMatch)) {
    manifest.content_scripts[0].matches.push(localMatch)
  }
  if (!manifest.web_accessible_resources[0].matches.includes(localMatch)) {
    manifest.web_accessible_resources[0].matches.push(localMatch)
  }

  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2))
  return TEST_EXT_ROOT
}

async function startStaticServer(): Promise<{ url: string; close: () => Promise<void> }> {
  const fixturesDir = path.resolve(__dirname)
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const file = url.pathname === '/' ? '/test-page.html' : url.pathname
    const filePath = path.join(fixturesDir, file)
    if (!filePath.startsWith(fixturesDir)) {
      res.statusCode = 403
      res.end('forbidden')
      return
    }
    try {
      const body = await fs.readFile(filePath)
      const ext = path.extname(filePath)
      const type =
        ext === '.html' ? 'text/html; charset=utf-8' :
        ext === '.js' ? 'application/javascript' :
        ext === '.css' ? 'text/css' : 'application/octet-stream'
      res.statusCode = 200
      res.setHeader('Content-Type', type)
      res.end(body)
    } catch {
      res.statusCode = 404
      res.end('not found')
    }
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const addr = server.address()
  if (!addr || typeof addr === 'string') throw new Error('server bind failed')
  return {
    url: `http://localhost:${addr.port}`,
    close: () => new Promise<void>((r) => server.close(() => r()))
  }
}

export const test = base.extend<Fixtures>({
  serverUrl: async ({}, use) => {
    const srv = await startStaticServer()
    await use(srv.url)
    await srv.close()
  },
  context: async ({ serverUrl }, use) => {
    const extPath = await prepareTestExtension(serverUrl)
    const userDataDir = path.resolve(__dirname, '..', '.user-data', String(Date.now()))
    const ctx = await chromium.launchPersistentContext(userDataDir, {
      headless: true,
      channel: 'chromium',
      args: [
        `--disable-extensions-except=${extPath}`,
        `--load-extension=${extPath}`,
        '--no-first-run',
        '--no-default-browser-check'
      ]
    })
    await use(ctx)
    await ctx.close()
    await fs.rm(userDataDir, { recursive: true, force: true })
  },
  extensionId: async ({ context }, use) => {
    let worker: Worker | undefined = context.serviceWorkers()[0]
    if (!worker) worker = await context.waitForEvent('serviceworker', { timeout: 10_000 })
    const id = new URL(worker.url()).host
    await use(id)
  },
  testPageUrl: async ({ serverUrl }, use) => {
    await use(`${serverUrl}/test-page.html`)
  },
  ext: async ({ context, extensionId, testPageUrl }, use) => {
    const popupUrl = `chrome-extension://${extensionId}/src/popup/index.html`
    const helpers: ExtHelpers = {
      async patchConfig(patch) {
        const page = await context.newPage()
        await page.goto(popupUrl)
        await page.evaluate(async (p) => {
          const existing =
            ((await chrome.storage.local.get('config'))['config'] as
              | Record<string, unknown>
              | undefined) ?? {}
          await chrome.storage.local.set({ config: { ...existing, ...p } })
        }, patch)
        await page.close()
      },
      async readConfig() {
        const page = await context.newPage()
        await page.goto(popupUrl)
        const cfg = await page.evaluate(async () => {
          const got = await chrome.storage.local.get('config')
          return got['config'] as Record<string, unknown> | undefined
        })
        await page.close()
        return cfg ?? {}
      },
      async openPopup() {
        const page = await context.newPage()
        await page.goto(popupUrl)
        return page
      },
      async openTestPage() {
        const page = await context.newPage()
        await page.goto(testPageUrl)
        await page.waitForLoadState('domcontentloaded')
        return page
      },
      async deactivateShadowMode() {
        // Push installedAt back 49h. The content script listens on
        // chrome.storage.onChanged, so the in-memory cache updates without
        // a reload — but tests typically open a fresh page after this anyway.
        await helpers.patchConfig({
          installedAt: Date.now() - 49 * 60 * 60 * 1000
        })
      }
    }
    await use(helpers)
  }
})

export const expect = test.expect
