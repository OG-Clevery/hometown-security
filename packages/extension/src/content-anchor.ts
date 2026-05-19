// HomeTown Security — Session Anchor content script.
// Runs on protected business domains (see manifest.config.ts).
// Generates fingerprint (requires DOM/Audio APIs unavailable in MV3 service
// worker) and sends it to the background for comparison and signaling.

import { generateFingerprint } from './fingerprint/generate'

type CachedAudioResponse = { audioContextHash?: string }

async function anchor(): Promise<void> {
  try {
    const cached = await chrome.runtime
      .sendMessage<unknown, CachedAudioResponse | undefined>({
        type: 'get-cached-audio-hash'
      })
      .catch(() => undefined)
    const fingerprint = await generateFingerprint(cached?.audioContextHash)
    await chrome.runtime
      .sendMessage({ type: 'fingerprint-collected', fingerprint })
      .catch(() => {
        /* background may be asleep; silent fail per CLAUDE.md §9 */
      })
  } catch {
    /* fail silently — degraded mode per CLAUDE.md §9 */
  }
}

void anchor()
