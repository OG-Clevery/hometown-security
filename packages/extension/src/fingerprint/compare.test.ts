import { describe, it, expect } from 'vitest'
import { compareFingerprints, DEFAULT_THRESHOLD } from './compare'
import type { Fingerprint } from '../storage/types'

function makeFingerprint(overrides: Partial<Fingerprint> = {}): Fingerprint {
  return {
    stable: {
      hardwareConcurrency: 8,
      platform: 'MacIntel',
      timezone: 'America/Chicago',
      ...(overrides.stable ?? {})
    },
    semiStable: {
      webglRenderer: 'ANGLE (Apple M1)',
      webglVendor: 'Google Inc. (Apple)',
      canvasHash: 'a'.repeat(64),
      audioContextHash: 'b'.repeat(64),
      screen: { width: 2560, height: 1440, colorDepth: 30 },
      ...(overrides.semiStable ?? {})
    }
  }
}

describe('compareFingerprints (F1–F9)', () => {
  it('F1: identity match returns isMatch=true, similarity=1', () => {
    const fp = makeFingerprint()
    const result = compareFingerprints(fp, fp)
    expect(result.isMatch).toBe(true)
    expect(result.similarity).toBe(1)
    expect(result.reason).toBe('match')
  })

  it('F2: single-byte canvas hash diff still matches (fuzzy success)', () => {
    const a = makeFingerprint()
    const b = makeFingerprint({
      semiStable: { ...a.semiStable, canvasHash: 'a'.repeat(63) + 'X' }
    })
    const result = compareFingerprints(a, b)
    expect(result.isMatch).toBe(true)
    expect(result.reason).toBe('match')
    expect(result.similarity).toBeGreaterThan(DEFAULT_THRESHOLD)
  })

  it('F3: hardwareConcurrency mismatch → stable-mismatch', () => {
    const a = makeFingerprint()
    const b = makeFingerprint({
      stable: { ...a.stable, hardwareConcurrency: 16 }
    })
    const result = compareFingerprints(a, b)
    expect(result.isMatch).toBe(false)
    expect(result.reason).toBe('stable-mismatch')
  })

  it('F4: platform mismatch (DevTools spoof) → stable-mismatch', () => {
    const a = makeFingerprint({ stable: { hardwareConcurrency: 8, platform: 'MacIntel', timezone: 'UTC' } })
    const b = makeFingerprint({ stable: { hardwareConcurrency: 8, platform: 'Win32', timezone: 'UTC' } })
    const result = compareFingerprints(a, b)
    expect(result.isMatch).toBe(false)
    expect(result.reason).toBe('stable-mismatch')
  })

  it('F5: timezone change (travel) → stable-mismatch (user can continue/re-anchor)', () => {
    const a = makeFingerprint({ stable: { hardwareConcurrency: 8, platform: 'MacIntel', timezone: 'America/Chicago' } })
    const b = makeFingerprint({ stable: { hardwareConcurrency: 8, platform: 'MacIntel', timezone: 'Europe/London' } })
    const result = compareFingerprints(a, b)
    expect(result.isMatch).toBe(false)
    expect(result.reason).toBe('stable-mismatch')
  })

  it('F6: identical input produces identical result across many calls (no flapping)', () => {
    const a = makeFingerprint()
    const b = makeFingerprint({
      semiStable: { ...a.semiStable, canvasHash: 'a'.repeat(50) + 'b'.repeat(14) }
    })
    const first = compareFingerprints(a, b)
    for (let i = 0; i < 100; i++) {
      expect(compareFingerprints(a, b)).toEqual(first)
    }
  })

  it('F7: first-run (no stored fingerprint) → reason=first-run, not anomaly', () => {
    const result = compareFingerprints(null, makeFingerprint())
    expect(result.reason).toBe('first-run')
    expect(result.isMatch).toBe(false)
  })

  it('F8: different WebGL renderer + vendor entirely → fuzzy-drift below threshold', () => {
    const a = makeFingerprint({
      semiStable: {
        webglRenderer: 'NVIDIA RTX 3080',
        webglVendor: 'NVIDIA',
        canvasHash: 'a'.repeat(64),
        audioContextHash: 'b'.repeat(64),
        screen: { width: 2560, height: 1440, colorDepth: 30 }
      }
    })
    const b = makeFingerprint({
      semiStable: {
        webglRenderer: 'Intel HD 620',
        webglVendor: 'Intel',
        canvasHash: 'a'.repeat(64),
        audioContextHash: 'b'.repeat(64),
        screen: { width: 2560, height: 1440, colorDepth: 30 }
      }
    })
    const result = compareFingerprints(a, b)
    expect(result.isMatch).toBe(false)
    expect(result.reason).toBe('fuzzy-drift')
    expect(result.similarity).toBeLessThan(DEFAULT_THRESHOLD)
  })

  it('F9: pure function — same input always produces same output (determinism)', () => {
    const a = makeFingerprint()
    const b = makeFingerprint({
      semiStable: { ...a.semiStable, canvasHash: 'z'.repeat(64) }
    })
    const results = Array.from({ length: 100 }, () => compareFingerprints(a, b))
    const first = results[0]
    expect(results.every((r) => r.similarity === first.similarity && r.isMatch === first.isMatch && r.reason === first.reason)).toBe(true)
  })

  it('custom threshold parameter is respected', () => {
    const a = makeFingerprint()
    const b = makeFingerprint({
      semiStable: { ...a.semiStable, canvasHash: 'a'.repeat(50) + 'b'.repeat(14) }
    })
    const lowThreshold = compareFingerprints(a, b, 0.5)
    const highThreshold = compareFingerprints(a, b, 0.99)
    expect(lowThreshold.isMatch).toBe(true)
    expect(highThreshold.isMatch).toBe(false)
  })
})
