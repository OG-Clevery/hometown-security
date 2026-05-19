// HomeTown Security — Clipboard Sieve content script.
// Runs on approved AI domains (see manifest.config.ts content_scripts).
// Listens for paste events, scores the content, and shows a Shadow DOM
// modal when the configured threshold is exceeded.

import { score } from './heuristics/score'
import { sanitize } from './heuristics/sanitize'
import { riskFromScore } from './risk'
import { storage } from './storage/storage'
import { showSieveModal } from './content-modal'

let scoreThreshold = 5
let enabled = true
let trustedDomains: string[] = []
let shadowActive = false
let shadowExpiresAt = 0

void (async () => {
  try {
    const [config, shadow] = await Promise.all([
      storage.getConfig(),
      storage.getShadowMode()
    ])
    scoreThreshold = config.scoreThreshold
    enabled = config.enabled
    trustedDomains = config.trustedDomains
    if (shadow) {
      shadowActive = shadow.active
      shadowExpiresAt = shadow.expiresAt
    }
  } catch {
    /* keep defaults */
  }
})()

document.addEventListener(
  'paste',
  (event: ClipboardEvent) => {
    const now = Date.now()

    if (shadowActive) {
      if (now < shadowExpiresAt) {
        void storage.incrementShadowNearMiss()
        return
      }
      shadowActive = false
      void chrome.runtime.sendMessage({ type: 'DEACTIVATE_SHADOW_MODE' })
    }

    if (!enabled) return
    if (trustedDomains.includes(window.location.hostname)) return

    const text = event.clipboardData?.getData('text/plain')
    if (!text) return

    const { total, matched } = score(text)
    const level = riskFromScore(total, scoreThreshold)
    if (level === 'low') return

    event.preventDefault()
    event.stopPropagation()
    const target = event.target as HTMLElement | null

    void showSieveModal({
      text,
      matchedIds: matched,
      hostname: window.location.hostname
    }).then((choice) => {
      if (choice === 'trust') {
        void chrome.runtime.sendMessage({
          type: 'ADD_TRUSTED_DOMAIN',
          hostname: window.location.hostname
        })
        trustedDomains = [...trustedDomains, window.location.hostname]
        if (target) insertText(target, text)
        return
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
