import type {
  StorageAdapter,
  FingerprintRecord,
  ConfigRecord,
  AnomalyRecord,
  ShadowModeRecord
} from './types'
import { AI_DOMAINS, PROTECTED_DOMAINS } from '../config/domains'

const KEY_FINGERPRINT = 'fingerprint'
const KEY_CONFIG = 'config'
const KEY_ANOMALY = 'anomaly'
const KEY_CACHED_AUDIO = 'cachedAudioContextHash'
const KEY_NOTIFICATION_LOG = 'notificationLog'
const KEY_SHADOW_MODE = 'shadowMode'

export const CURRENT_SCHEMA_VERSION = 1 as const

export function defaultConfig(): ConfigRecord {
  return {
    schemaVersion: 1,
    protectedDomains: [...PROTECTED_DOMAINS],
    aiDomains: [...AI_DOMAINS],
    scoreThreshold: 5,
    enabled: true,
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
      const raw = await adapter.get(KEY_CONFIG)
      if (!raw) return defaultConfig()
      return { ...defaultConfig(), ...(raw as ConfigRecord) }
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
    async addTrustedDomain(hostname: string): Promise<void> {
      const config = await api.getConfig()
      if (!config.trustedDomains.includes(hostname)) {
        await api.setConfig({ ...config, trustedDomains: [...config.trustedDomains, hostname] })
      }
    },
    async removeTrustedDomain(hostname: string): Promise<void> {
      const config = await api.getConfig()
      await api.setConfig({
        ...config,
        trustedDomains: config.trustedDomains.filter((d) => d !== hostname)
      })
    },
    async getShadowMode(): Promise<ShadowModeRecord | null> {
      const raw = await adapter.get(KEY_SHADOW_MODE)
      return (raw as ShadowModeRecord | undefined) ?? null
    },
    async setShadowMode(rec: ShadowModeRecord): Promise<void> {
      await adapter.set(KEY_SHADOW_MODE, rec)
    },
    async incrementShadowNearMiss(): Promise<void> {
      const rec = await api.getShadowMode()
      if (!rec) return
      await api.setShadowMode({ ...rec, nearMissCount: rec.nearMissCount + 1 })
    },
    async deactivateShadowMode(): Promise<void> {
      const rec = await api.getShadowMode()
      if (!rec) return
      await api.setShadowMode({ ...rec, active: false })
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
