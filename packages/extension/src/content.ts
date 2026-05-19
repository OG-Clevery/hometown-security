// HomeTown Security — Clipboard Sieve content script.
// Runs on approved AI domains (see manifest.config.ts content_scripts).
// On paste of a high-risk payload: routes through Shadow Mode (silent
// observation for the first 48h), Trusted Domains (silent allow), or the
// Sieve modal. Modal choices: sanitize, allow once, or trust this domain.

import { score } from './heuristics/score'
import { sanitize } from './heuristics/sanitize'
import { buildPreview } from './heuristics/preview'
import { riskFromScore } from './risk'
import { storage } from './storage/storage'
import { showSieveModal } from './content-modal'
import { SHADOW_MODE_DURATION_MS } from './storage/types'

// Cache config at top-level so the paste handler can decide whether to
// preventDefault() synchronously. The cache is refreshed on every
// chrome.storage change so popup toggles (active protection now,
// trust-domain additions) propagate without reload.
type CachedConfig = {
  enabled: boolean
  scoreThreshold: number
  trustedDomains: string[]
  installedAt: number
}

let cache: CachedConfig = {
  enabled: true,
  scoreThreshold: 5,
  trustedDomains: [],
  installedAt: Date.now()
}

void (async () => {
  try {
    const cfg = await storage.getConfig()
    cache = {
      enabled: cfg.enabled,
      scoreThreshold: cfg.scoreThreshold,
      trustedDomains: cfg.trustedDomains,
      installedAt: cfg.installedAt
    }
  } catch {
    /* keep defaults */
  }
})()

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes.config) return
  const next = changes.config.newValue as Partial<CachedConfig> | undefined
  if (!next) return
  cache = {
    enabled: next.enabled ?? cache.enabled,
    scoreThreshold: next.scoreThreshold ?? cache.scoreThreshold,
    trustedDomains: next.trustedDomains ?? cache.trustedDomains,
    installedAt: next.installedAt ?? cache.installedAt
  }
})

document.addEventListener(
  'paste',
  (event: ClipboardEvent) => {
    if (!cache.enabled) return
    const text = event.clipboardData?.getData('text/plain')
    if (!text) return

    const level = riskFromScore(score(text), cache.scoreThreshold)
    if (level === 'low') return

    const hostname = location.hostname
    if (cache.trustedDomains.includes(hostname)) return

    if (Date.now() - cache.installedAt < SHADOW_MODE_DURATION_MS) {
      void storage.incrementNearMissCount()
      return
    }

    event.preventDefault()
    event.stopPropagation()
    const target = event.target as HTMLElement | null

    const preview = buildPreview(text)
    void showSieveModal({ hostname, preview }).then(async (choice) => {
      if (choice === 'trust') {
        await storage.addTrustedDomain(hostname)
      }
      const finalText = choice === 'sanitize' ? sanitize(text) : text
      if (target) insertText(target, finalText)
    })
  },
  { capture: true }
)

function insertText(target: HTMLElement, text: string): void {
  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement
  ) {
    const start = target.selectionStart ?? target.value.length
    const end = target.selectionEnd ?? target.value.length
    target.value = target.value.slice(0, start) + text + target.value.slice(end)
    target.setSelectionRange(start + text.length, start + text.length)
    target.dispatchEvent(new Event('input', { bubbles: true }))
    return
  }
  if (target.isContentEditable) {
    target.focus()
    document.execCommand('insertText', false, text)
  }
}
