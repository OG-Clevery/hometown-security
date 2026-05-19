import type {
  StorageAdapter,
  FingerprintRecord,
  ConfigRecord
} from './types'
import { AI_DOMAINS, PROTECTED_DOMAINS } from '../config/domains'

const KEY_FINGERPRINT = 'fingerprint'
const KEY_CONFIG = 'config'

export const CURRENT_SCHEMA_VERSION = 1 as const

export function defaultConfig(): ConfigRecord {
  return {
    schemaVersion: 1,
    protectedDomains: [...PROTECTED_DOMAINS],
    aiDomains: [...AI_DOMAINS],
    scoreThreshold: 5,
    enabled: true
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
    async getConfig(): Promise<ConfigRecord> {
      const raw = await adapter.get(KEY_CONFIG)
      return (raw as ConfigRecord | undefined) ?? defaultConfig()
    },
    async setConfig(rec: ConfigRecord): Promise<void> {
      await adapter.set(KEY_CONFIG, rec)
    },
    async updateConfig(partial: Partial<ConfigRecord>): Promise<void> {
      const current = await api.getConfig()
      await api.setConfig({ ...current, ...partial })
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
