import type {
  StorageAdapter,
  FingerprintRecord,
  ConfigRecord,
  AnomalyRecord
} from './types'
import { SHADOW_MODE_DURATION_MS } from './types'
import { AI_DOMAINS, PROTECTED_DOMAINS } from '../config/domains'

const KEY_FINGERPRINT = 'fingerprint'
const KEY_CONFIG = 'config'
const KEY_ANOMALY = 'anomaly'
const KEY_CACHED_AUDIO = 'cachedAudioContextHash'
const KEY_NOTIFICATION_LOG = 'notificationLog'

export const CURRENT_SCHEMA_VERSION = 1 as const

export function defaultConfig(now: number = Date.now()): ConfigRecord {
  return {
    schemaVersion: 1,
    protectedDomains: [...PROTECTED_DOMAINS],
    aiDomains: [...AI_DOMAINS],
    scoreThreshold: 5,
    enabled: true,
    installedAt: now,
    nearMissCount: 0,
    trustedDomains: []
  }
}

export function createStorage(adapter: StorageAdapter) {
  const api = {
    async getFingerprint(): Promise<FingerprintRecord | null> {
      const raw = await adapter.get(KEY_FINGERPRINT)
      return (raw as FingerprintRecord | undefined) ?? null
    },
    async setFingerprint(rec: FingerprintRecord): Promise<void> {
      await adapter.set(KEY_FINGERPRINT, rec)
    },
    async clearFingerprint(): Promise<void> {
      await adapter.set(KEY_FINGERPRINT, null)
    },
    async getConfig(): Promise<ConfigRecord> {
      const raw = (await adapter.get(KEY_CONFIG)) as
        | Partial<ConfigRecord>
        | undefined
      const defaults = defaultConfig()
      if (!raw) {
        // First read — anchor and persist so installedAt is stable across
        // future reads (otherwise the 48-hour shadow window would reset on
        // every call).
        await adapter.set(KEY_CONFIG, defaults)
        return defaults
      }
      // Backfill additive fields for legacy records (pre-shadow-mode).
      const merged: ConfigRecord = {
        ...defaults,
        ...raw,
        installedAt: raw.installedAt ?? defaults.installedAt,
        nearMissCount: raw.nearMissCount ?? 0,
        trustedDomains: raw.trustedDomains ?? []
      }
      if (
        raw.installedAt === undefined ||
        raw.nearMissCount === undefined ||
        raw.trustedDomains === undefined
      ) {
        await adapter.set(KEY_CONFIG, merged)
      }
      return merged
    },
    async setConfig(rec: ConfigRecord): Promise<void> {
      await adapter.set(KEY_CONFIG, rec)
    },
    async updateConfig(partial: Partial<ConfigRecord>): Promise<void> {
      const current = await api.getConfig()
      await api.setConfig({ ...current, ...partial })
    },
    async getAnomaly(): Promise<AnomalyRecord | null> {
      const raw = await adapter.get(KEY_ANOMALY)
      return (raw as AnomalyRecord | undefined) ?? null
    },
    async setAnomaly(rec: AnomalyRecord): Promise<void> {
      await adapter.set(KEY_ANOMALY, rec)
    },
    async clearAnomaly(): Promise<void> {
      await adapter.set(KEY_ANOMALY, null)
    },
    async getCachedAudioContextHash(): Promise<string | null> {
      const raw = await adapter.get(KEY_CACHED_AUDIO)
      return (raw as string | undefined) ?? null
    },
    async setCachedAudioContextHash(hash: string): Promise<void> {
      await adapter.set(KEY_CACHED_AUDIO, hash)
    },
    async getNotificationLog(): Promise<Record<string, number>> {
      const raw = await adapter.get(KEY_NOTIFICATION_LOG)
      return (raw as Record<string, number> | undefined) ?? {}
    },
    async recordNotificationFire(domain: string, now: number = Date.now()): Promise<void> {
      const log = await api.getNotificationLog()
      log[domain] = now
      await adapter.set(KEY_NOTIFICATION_LOG, log)
    },
    async isShadowMode(now: number = Date.now()): Promise<boolean> {
      const cfg = await api.getConfig()
      return now - cfg.installedAt < SHADOW_MODE_DURATION_MS
    },
    async deactivateShadowMode(now: number = Date.now()): Promise<void> {
      await api.updateConfig({ installedAt: now - SHADOW_MODE_DURATION_MS })
    },
    async incrementNearMissCount(): Promise<number> {
      const cfg = await api.getConfig()
      const next = cfg.nearMissCount + 1
      await api.updateConfig({ nearMissCount: next })
      return next
    },
    async isTrustedDomain(host: string): Promise<boolean> {
      const cfg = await api.getConfig()
      return cfg.trustedDomains.includes(host)
    },
    async addTrustedDomain(host: string): Promise<void> {
      const cfg = await api.getConfig()
      if (cfg.trustedDomains.includes(host)) return
      await api.updateConfig({ trustedDomains: [...cfg.trustedDomains, host] })
    },
    async removeTrustedDomain(host: string): Promise<void> {
      const cfg = await api.getConfig()
      await api.updateConfig({
        trustedDomains: cfg.trustedDomains.filter((d) => d !== host)
      })
    }
  }
  return api
}

export const chromeStorageAdapter: StorageAdapter = {
  async get(key) {
    const result = await chrome.storage.local.get(key)
    return result[key]
  },
  async set(key, value) {
    await chrome.storage.local.set({ [key]: value })
  }
}

export const storage = createStorage(chromeStorageAdapter)

export type Storage = ReturnType<typeof createStorage>
