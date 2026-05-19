import { describe, it, expect } from 'vitest'
import { riskFromScore, riskFromFingerprint } from './index'
import type { ComparisonResult } from '../fingerprint/compare'

describe('riskFromScore', () => {
  it('returns low when score is below threshold', () => {
    expect(riskFromScore(0, 5)).toBe('low')
    expect(riskFromScore(4, 5)).toBe('low')
  })

  it('returns medium at the threshold boundary', () => {
    expect(riskFromScore(5, 5)).toBe('medium')
  })

  it('returns medium when between 1× and 2× threshold', () => {
    expect(riskFromScore(7, 5)).toBe('medium')
    expect(riskFromScore(9, 5)).toBe('medium')
  })

  it('returns high at 2× threshold and above', () => {
    expect(riskFromScore(10, 5)).toBe('high')
    expect(riskFromScore(20, 5)).toBe('high')
  })

  it('respects custom thresholds', () => {
    expect(riskFromScore(7, 10)).toBe('low')
    expect(riskFromScore(10, 10)).toBe('medium')
    expect(riskFromScore(20, 10)).toBe('high')
  })
})

describe('riskFromFingerprint', () => {
  const make = (reason: ComparisonResult['reason']): ComparisonResult => ({
    isMatch: reason === 'match',
    similarity: reason === 'match' ? 1 : 0,
    reason
  })

  it('returns low for first-run', () => {
    expect(riskFromFingerprint(make('first-run'))).toBe('low')
  })

  it('returns low for match', () => {
    expect(riskFromFingerprint(make('match'))).toBe('low')
  })

  it('returns medium for fuzzy-drift', () => {
    expect(riskFromFingerprint(make('fuzzy-drift'))).toBe('medium')
  })

  it('returns high for stable-mismatch', () => {
    expect(riskFromFingerprint(make('stable-mismatch'))).toBe('high')
  })
})
