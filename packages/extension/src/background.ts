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

chrome.runtime.onInstalled.addListener(() => {
  console.info('[HomeTown Security] installed')
  void syncUserWatchedScripts()
})

chrome.runtime.onStartup.addListener(() => {
  void syncUserWatchedScripts()
})

// Storage change → re-sync user-watched content scripts. The popup writes
// userWatchedDomains directly; this listener picks up the change and either
// registers new entries or removes ones the user deleted.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes.config) return
  const oldWatched =
    (changes.config.oldValue as { userWatchedDomains?: string[] } | undefined)
      ?.userWatchedDomains ?? []
  const newWatched =
    (changes.config.newValue as { userWatchedDomains?: string[] } | undefined)
      ?.userWatchedDomains ?? []
  if (oldWatched.join('|') === newWatched.join('|')) return
  void syncUserWatchedScripts()
})

// webNavigation kept registered to satisfy MV3 rehydration discipline.
// Active fingerprint collection happens via content-anchor.ts which has
// the DOM/Audio APIs that the service worker lacks.
chrome.webNavigation.onBeforeNavigate.addListener(() => {
  /* no-op; anchoring runs in content script */
})

// Programmatic content-script registration for user-watched hosts.
//
// Invariants (CLAUDE.md §10, .claude/rules/extension.md):
// - Only registers scripts for hosts that BOTH appear in userWatchedDomains
//   AND have a granted chrome.permissions entry. If the user has revoked
//   the host permission via Chrome's UI, we skip registration even if the
//   host is still in storage.
// - Uses the same content-script js paths as the static AI-domain entry
//   (read from chrome.runtime.getManifest()), so the deterministic bundle
//   stays canonical — no separate user-domain build artifact.
// - All script IDs are prefixed `user-watched-` so this function never
//   touches any static content-scripts registrations (those are managed
//   by the manifest, not by chrome.scripting).
async function syncUserWatchedScripts(): Promise<void> {
  let watched: string[]
  try {
    const cfg = await storage.getConfig()
    watched = cfg.userWatchedDomains
  } catch {
    return
  }

  // Unregister any previously-registered user-watched scripts. This is the
  // truth table for what should currently be registered; we rebuild from
  // scratch on every change.
  try {
    const existing = await chrome.scripting.getRegisteredContentScripts()
    const toRemove = existing
      .filter((s) => s.id?.startsWith('user-watched-'))
      .map((s) => s.id!)
      .filter((id): id is string => Boolean(id))
    if (toRemove.length > 0) {
      await chrome.scripting.unregisterContentScripts({ ids: toRemove })
    }
  } catch {
    /* nothing to unregister yet */
  }

  // Pull the canonical content-script js list from the manifest so we
  // register the same bundle the static content_scripts entry uses.
  const manifest = chrome.runtime.getManifest()
  const sanitizerScript = manifest.content_scripts?.[0]
  const js = sanitizerScript?.js
  if (!js || js.length === 0) return

  for (const host of watched) {
    const origin = `https://${host}/*`
    let hasPermission = false
    try {
      hasPermission = await chrome.permissions.contains({ origins: [origin] })
    } catch {
      hasPermission = false
    }
    if (!hasPermission) continue

    try {
      await chrome.scripting.registerContentScripts([
        {
          id: `user-watched-${host}`,
          matches: [origin],
          js,
          runAt: 'document_idle'
        }
      ])
    } catch (err) {
      console.warn(
        `[HomeTown Security] failed to register content script for ${host}`,
        err
      )
    }
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'get-cached-audio-hash') {
    void (async () => {
      const audioContextHash = await storage.getCachedAudioContextHash()
      sendResponse({ audioContextHash: audioContextHash ?? undefined })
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
