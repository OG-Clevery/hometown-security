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

void (async () => {
  try {
    const config = await storage.getConfig()
    scoreThreshold = config.scoreThreshold
    enabled = config.enabled
  } catch {
    /* keep defaults */
  }
})()

document.addEventListener(
  'paste',
  (event: ClipboardEvent) => {
    if (!enabled) return
    const text = event.clipboardData?.getData('text/plain')
    if (!text) return

    const level = riskFromScore(score(text), scoreThreshold)
    if (level === 'low') return

    event.preventDefault()
    event.stopPropagation()
    const target = event.target as HTMLElement | null

    void showSieveModal().then((choice) => {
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
