import { describe, it, expect } from 'vitest'
import { createStorage, defaultConfig } from './storage'
import { createMemoryAdapter } from './memory-adapter'
import type { FingerprintRecord } from './types'

function sampleFingerprint(): FingerprintRecord {
  return {
    schemaVersion: 1,
    fingerprint: {
      stable: { hardwareConcurrency: 8, platform: 'MacIntel', timezone: 'UTC' },
      semiStable: {
        webglRenderer: 'mock',
        webglVendor: 'mock',
        canvasHash: 'abc',
        audioContextHash: 'def',
        screen: { width: 1920, height: 1080, colorDepth: 24 }
      }
    },
    hash: 'sha256:test',
    anchoredAt: 1000
  }
}

describe('storage', () => {
  it('returns null when fingerprint is unset', async () => {
    const s = createStorage(createMemoryAdapter())
    expect(await s.getFingerprint()).toBe(null)
  })

  it('stores and retrieves fingerprint', async () => {
    const s = createStorage(createMemoryAdapter())
    const rec = sampleFingerprint()
    await s.setFingerprint(rec)
    expect(await s.getFingerprint()).toEqual(rec)
  })

  it('returns default config when unset', async () => {
    const s = createStorage(createMemoryAdapter())
    const cfg = await s.getConfig()
    expect(cfg.schemaVersion).toBe(1)
    expect(cfg.enabled).toBe(true)
    expect(cfg.scoreThreshold).toBe(5)
    expect(cfg.aiDomains).toContain('claude.ai')
    expect(cfg.protectedDomains).toContain('stripe.com')
  })

  it('persists partial updates via updateConfig', async () => {
    const s = createStorage(createMemoryAdapter())
    await s.updateConfig({ enabled: false, scoreThreshold: 10 })
    const cfg = await s.getConfig()
    expect(cfg.enabled).toBe(false)
    expect(cfg.scoreThreshold).toBe(10)
    expect(cfg.aiDomains).toContain('claude.ai')
  })

  it('overwrites config entirely with setConfig', async () => {
    const s = createStorage(createMemoryAdapter())
    const custom = { ...defaultConfig(), enabled: false, scoreThreshold: 7 }
    await s.setConfig(custom)
    expect(await s.getConfig()).toEqual(custom)
  })

  it('preserves stored data across multiple operations', async () => {
    const s = createStorage(createMemoryAdapter())
    const rec = sampleFingerprint()
    await s.setFingerprint(rec)
    await s.updateConfig({ enabled: false })
    expect(await s.getFingerprint()).toEqual(rec)
    expect((await s.getConfig()).enabled).toBe(false)
  })
})
