import { describe, it, expect } from 'vitest'
import { createStorage, defaultConfig } from './storage'
import { createMemoryAdapter } from './memory-adapter'
import type { FingerprintRecord, AnomalyRecord } from './types'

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

  it('returns null when anomaly is unset', async () => {
    const s = createStorage(createMemoryAdapter())
    expect(await s.getAnomaly()).toBe(null)
  })

  it('persists and clears anomaly records', async () => {
    const s = createStorage(createMemoryAdapter())
    const anomaly: AnomalyRecord = {
      schemaVersion: 1,
      detectedAt: 1000,
      fromFingerprintHash: 'sha256:prev',
      severity: 'stable-mismatch'
    }
    await s.setAnomaly(anomaly)
    expect(await s.getAnomaly()).toEqual(anomaly)
    await s.clearAnomaly()
    expect(await s.getAnomaly()).toBe(null)
  })

  it('persists and retrieves cached audio context hash', async () => {
    const s = createStorage(createMemoryAdapter())
    expect(await s.getCachedAudioContextHash()).toBe(null)
    await s.setCachedAudioContextHash('sha256:audio')
    expect(await s.getCachedAudioContextHash()).toBe('sha256:audio')
  })

  it('clearFingerprint resets stored fingerprint to null (next visit re-anchors)', async () => {
    const s = createStorage(createMemoryAdapter())
    await s.setFingerprint(sampleFingerprint())
    expect(await s.getFingerprint()).not.toBe(null)
    await s.clearFingerprint()
    expect(await s.getFingerprint()).toBe(null)
  })

  it('notification log starts empty and records per-domain timestamps', async () => {
    const s = createStorage(createMemoryAdapter())
    expect(await s.getNotificationLog()).toEqual({})
    await s.recordNotificationFire('stripe.com', 1000)
    await s.recordNotificationFire('mail.google.com', 2000)
    expect(await s.getNotificationLog()).toEqual({
      'stripe.com': 1000,
      'mail.google.com': 2000
    })
  })

  it('recordNotificationFire overwrites prior timestamp for the same domain', async () => {
    const s = createStorage(createMemoryAdapter())
    await s.recordNotificationFire('stripe.com', 1000)
    await s.recordNotificationFire('stripe.com', 5000)
    expect((await s.getNotificationLog())['stripe.com']).toBe(5000)
  })

  it('default config seeds trustedDomains as an empty array', async () => {
    const s = createStorage(createMemoryAdapter())
    const cfg = await s.getConfig()
    expect(cfg.trustedDomains).toEqual([])
  })

  it('getConfig backfills trustedDomains for legacy records (pre-allowlist)', async () => {
    const adapter = createMemoryAdapter()
    await adapter.set('config', {
      schemaVersion: 1,
      protectedDomains: ['stripe.com'],
      aiDomains: ['claude.ai'],
      scoreThreshold: 5,
      enabled: true
    })
    const s = createStorage(adapter)
    const cfg = await s.getConfig()
    expect(cfg.trustedDomains).toEqual([])
  })

  it('default config seeds userWatchedDomains as an empty array', async () => {
    const s = createStorage(createMemoryAdapter())
    const cfg = await s.getConfig()
    expect(cfg.userWatchedDomains).toEqual([])
  })

  it('getConfig backfills userWatchedDomains for legacy records (pre-Watched-Domains)', async () => {
    const adapter = createMemoryAdapter()
    // Legacy record that already has trustedDomains but no userWatchedDomains
    await adapter.set('config', {
      schemaVersion: 1,
      protectedDomains: ['stripe.com'],
      aiDomains: ['claude.ai'],
      scoreThreshold: 5,
      enabled: true,
      trustedDomains: ['notion.so']
    })
    const s = createStorage(adapter)
    const cfg = await s.getConfig()
    expect(cfg.userWatchedDomains).toEqual([])
    // Existing trustedDomains preserved exactly
    expect(cfg.trustedDomains).toEqual(['notion.so'])
  })

  it('user-watched domain helpers add, dedupe, and remove without disturbing other fields', async () => {
    const s = createStorage(createMemoryAdapter())
    await s.addUserWatchedDomain('chat.mistral.ai')
    await s.addUserWatchedDomain('chat.mistral.ai') // duplicate add is a no-op
    expect((await s.getConfig()).userWatchedDomains).toEqual(['chat.mistral.ai'])
    await s.addUserWatchedDomain('poe.com')
    expect((await s.getConfig()).userWatchedDomains).toEqual([
      'chat.mistral.ai',
      'poe.com'
    ])
    await s.removeUserWatchedDomain('chat.mistral.ai')
    expect((await s.getConfig()).userWatchedDomains).toEqual(['poe.com'])
    // Removing a host not in the list is a no-op (graceful)
    await s.removeUserWatchedDomain('nonexistent.example')
    expect((await s.getConfig()).userWatchedDomains).toEqual(['poe.com'])
  })

  it('trusted domain helpers add, check, and remove without duplicates', async () => {
    const s = createStorage(createMemoryAdapter())
    expect(await s.isTrustedDomain('claude.ai')).toBe(false)
    await s.addTrustedDomain('claude.ai')
    await s.addTrustedDomain('claude.ai')
    expect((await s.getConfig()).trustedDomains).toEqual(['claude.ai'])
    expect(await s.isTrustedDomain('claude.ai')).toBe(true)
    await s.addTrustedDomain('chat.openai.com')
    await s.removeTrustedDomain('claude.ai')
    expect((await s.getConfig()).trustedDomains).toEqual(['chat.openai.com'])
  })
})
