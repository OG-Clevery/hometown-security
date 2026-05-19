import { describe, it, expect } from 'vitest'
import { stringSimilarity, structuralSimilarity } from './similarity'

describe('stringSimilarity', () => {
  it('returns 1 for identical strings', () => {
    expect(stringSimilarity('abc', 'abc')).toBe(1)
  })

  it('returns 1 for two empty strings', () => {
    expect(stringSimilarity('', '')).toBe(1)
  })

  it('returns ~0.984 for single-byte diff in 64-char hash (F2 boundary)', () => {
    const a = 'a'.repeat(64)
    const b = 'a'.repeat(63) + 'b'
    expect(stringSimilarity(a, b)).toBeCloseTo(63 / 64, 4)
  })

  it('returns 0 for entirely different equal-length strings', () => {
    expect(stringSimilarity('aaa', 'bbb')).toBe(0)
  })

  it('penalizes different lengths', () => {
    expect(stringSimilarity('abcd', 'ab')).toBe(0.5)
  })
})

describe('structuralSimilarity', () => {
  it('returns 1 for identical objects', () => {
    expect(structuralSimilarity({ a: 1, b: 2 }, { a: 1, b: 2 })).toBe(1)
  })

  it('returns 2/3 when one of three fields differs', () => {
    expect(
      structuralSimilarity(
        { width: 1920, height: 1080, colorDepth: 24 },
        { width: 1920, height: 1080, colorDepth: 30 }
      )
    ).toBeCloseTo(2 / 3, 4)
  })

  it('returns 0 when all fields differ', () => {
    expect(
      structuralSimilarity({ a: 1, b: 2 }, { a: 3, b: 4 })
    ).toBe(0)
  })

  it('returns 1 for two empty objects', () => {
    expect(structuralSimilarity({}, {})).toBe(1)
  })
})
