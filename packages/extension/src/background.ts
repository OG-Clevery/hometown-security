// HomeTown Security — background service worker.
// Listener registrations at top-level scope to satisfy MV3 service worker
// rehydration discipline (CLAUDE.md §4, .claude/rules/extension.md).

import { compareFingerprints } from './fingerprint/compare'
import { riskFromFingerprint } from './risk'
import { canFireWithinWindow } from './risk/rate-limit'
import { storage } from './storage/storage'
import type { FingerprintRecord, AnomalySeverity } from './storage/types'

const BADGE_COLOR_ANOMALY = '#cc0000'

// Tiny inline PNG icon for chrome.notifications.create (iconUrl required).
// 16x16 dark Obsidian Black square — minimal valid placeholder.
const NOTIFICATION_ICON_DATA_URI =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAH0lEQVR42mNgYGD4z0AswK4SAtCNHFUwqmBUwagCQgUACzwBLW4KCM4AAAAASUVORK5CYII='

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') {
    void (async () => {
      const existing = await storage.getShadowMode()
      if (!existing) {
        await storage.setShadowMode({
          schemaVersion: 1,
          active: true,
          expiresAt: Date.now() + 172_800_000,
          nearMissCount: 0
        })
      }
    })()
  }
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
  if (msg?.type === 'DEACTIVATE_SHADOW_MODE') {
    void storage.deactivateShadowMode()
    return false
  }
  if (msg?.type === 'ADD_TRUSTED_DOMAIN') {
    void (async () => {
      await storage.addTrustedDomain(msg.hostname as string)
      sendResponse({ ok: true })
    })()
    return true
  }
  if (msg?.type === 'fingerprint-collected') {
    const url = _sender.url ?? _sender.tab?.url ?? ''
    let domain = 'unknown'
    try {
      if (url) domain = new URL(url).hostname
    } catch {
      /* leave as 'unknown' */
    }
    void handleFingerprint(msg.fingerprint as FingerprintRecord, domain)
    return false
  }
  return false
})

async function handleFingerprint(
  current: FingerprintRecord,
  domain: string
): Promise<void> {
  await storage.setCachedAudioContextHash(
    current.fingerprint.semiStable.audioContextHash
  )

  const stored = await storage.getFingerprint()
  const result = compareFingerprints(
    stored?.fingerprint ?? null,
    current.fingerprint
  )

  // Control flow (storage decisions) is driven by result.reason — these are
  // fingerprint-specific transitions, not general risk decisions.
  if (result.reason === 'first-run') {
    await storage.setFingerprint(current)
    await clearAnomalySurface()
    return
  }
  if (result.reason === 'match') {
    await clearAnomalySurface()
    return
  }

  // Anomaly path: persist with the right severity, then surface UI based on
  // the unified risk level. Mapping invariants (CLAUDE.md §10): only HIGH
  // fires chrome.notifications, and only from this fingerprint code path.
  const severity = result.reason satisfies AnomalySeverity
  await persistAnomaly(stored?.hash ?? '', severity)

  const level = riskFromFingerprint(result)
  if (level === 'high') {
    await setAnomalyBadge()
    // Per-domain rate limit. Badge stays visible regardless (a persistent
    // surface), but chrome.notifications.create suppresses repeated fires
    // within the window so multi-tab / cross-protected-domain sessions
    // don't spam the OS notification center.
    const log = await storage.getNotificationLog()
    const now = Date.now()
    if (canFireWithinWindow(log[domain], now)) {
      await fireAnomalyNotification()
      await storage.recordNotificationFire(domain, now)
    }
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
