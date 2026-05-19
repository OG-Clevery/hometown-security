// HomeTown Security — background service worker.
// Listener registrations at top-level scope to satisfy MV3 service worker
// rehydration discipline (CLAUDE.md §4, .claude/rules/extension.md).

import { compareFingerprints } from './fingerprint/compare'
import { storage } from './storage/storage'
import type { FingerprintRecord, AnomalySeverity } from './storage/types'

const BADGE_COLOR_ANOMALY = '#cc0000'

// Tiny inline PNG icon for chrome.notifications.create (iconUrl required).
// 16x16 dark Obsidian Black square — minimal valid placeholder.
const NOTIFICATION_ICON_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAH0lEQVR42mNgYGD4z0AswK4SAtCNHFUwqmBUwagCQgUACzwBLW4KCM4AAAAASUVORK5CYII='

chrome.runtime.onInstalled.addListener(() => {
  console.info('[HomeTown Security] installed')
})

// webNavigation kept registered to satisfy MV3 rehydration discipline.
// Active fingerprint collection happens via content-anchor.ts which has
// the DOM/Audio APIs that the service worker lacks.
chrome.webNavigation.onBeforeNavigate.addListener(() => {
  /* no-op; anchoring runs in content script */
})

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'get-cached-audio-hash') {
    void (async () => {
      const audioContextHash = await storage.getCachedAudioContextHash()
      sendResponse({ audioContextHash: audioContextHash ?? undefined })
    })()
    return true
  }
  if (msg?.type === 'fingerprint-collected') {
    void handleFingerprint(msg.fingerprint as FingerprintRecord)
    return false
  }
  return false
})

async function handleFingerprint(current: FingerprintRecord): Promise<void> {
  await storage.setCachedAudioContextHash(
    current.fingerprint.semiStable.audioContextHash
  )

  const stored = await storage.getFingerprint()
  const result = compareFingerprints(
    stored?.fingerprint ?? null,
    current.fingerprint
  )

  switch (result.reason) {
    case 'first-run':
      await storage.setFingerprint(current)
      await clearAnomalySurface()
      return
    case 'match':
      await clearAnomalySurface()
      return
    case 'fuzzy-drift':
      await persistAnomaly(stored?.hash ?? '', 'fuzzy-drift')
      return
    case 'stable-mismatch':
      await persistAnomaly(stored?.hash ?? '', 'stable-mismatch')
      await setAnomalyBadge()
      await fireAnomalyNotification()
      return
  }
}

async function persistAnomaly(
  fromHash: string,
  severity: AnomalySeverity
): Promise<void> {
  await storage.setAnomaly({
    schemaVersion: 1,
    detectedAt: Date.now(),
    fromFingerprintHash: fromHash,
    severity
  })
}

async function clearAnomalySurface(): Promise<void> {
  await storage.clearAnomaly()
  await chrome.action.setBadgeText({ text: '' })
}

async function setAnomalyBadge(): Promise<void> {
  await chrome.action.setBadgeText({ text: '!' })
  await chrome.action.setBadgeBackgroundColor({ color: BADGE_COLOR_ANOMALY })
}

async function fireAnomalyNotification(): Promise<void> {
  try {
    await chrome.notifications.create({
      type: 'basic',
      iconUrl: NOTIFICATION_ICON_DATA_URI,
      title: 'Unexpected device profile',
      message: 'Open HomeTown Security to review.',
      priority: 1
    })
  } catch {
    /* degrade gracefully — badge still visible */
  }
}
