import type {
  StorageAdapter,
  FingerprintRecord,
  ConfigRecord,
  AnomalyRecord
} from './types'
import { AI_DOMAINS, PROTECTED_DOMAINS } from '../config/domains'

const KEY_FINGERPRINT = 'fingerprint'
const KEY_CONFIG = 'config'
const KEY_ANOMALY = 'anomaly'
const KEY_CACHED_AUDIO = 'cachedAudioContextHash'
const KEY_NOTIFICATION_LOG = 'notificationLog'

export const CURRENT_SCHEMA_VERSION = 1 as const

export function defaultConfig(): ConfigRecord {
  return {
    schemaVersion: 1,
    protectedDomains: [...PROTECTED_DOMAINS],
    aiDomains: [...AI_DOMAINS],
    scoreThreshold: 5,
    enabled: true,
    trustedDomains: [],
    userWatchedDomains: []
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
      if (!raw) return defaultConfig()
      // Backfill optional fields for legacy records:
      // - trustedDomains: added with the in-modal "Trust this domain"
      // - userWatchedDomains: added with the popup Watched Domains section
      const needsBackfill =
        raw.trustedDomains === undefined ||
        raw.userWatchedDomains === undefined
      if (needsBackfill) {
        const merged: ConfigRecord = {
          ...defaultConfig(),
          ...raw,
          trustedDomains: raw.trustedDomains ?? [],
          userWatchedDomains: raw.userWatchedDomains ?? []
        }
        await adapter.set(KEY_CONFIG, merged)
        return merged
      }
      return { ...defaultConfig(), ...raw } as ConfigRecord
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
    },
    async addUserWatchedDomain(host: string): Promise<void> {
      const cfg = await api.getConfig()
      if (cfg.userWatchedDomains.includes(host)) return
      await api.updateConfig({
        userWatchedDomains: [...cfg.userWatchedDomains, host]
      })
    },
    async removeUserWatchedDomain(host: string): Promise<void> {
      const cfg = await api.getConfig()
      await api.updateConfig({
        userWatchedDomains: cfg.userWatchedDomains.filter((d) => d !== host)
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
