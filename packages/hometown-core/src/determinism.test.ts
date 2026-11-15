import { describe, it, expect } from 'vitest'
import { sanitize } from './sanitize.js'
import { PATTERNS } from './patterns/index.js'

const LIVE_A = 'sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz'
const LIVE_B = 'sk_live_99ZzYyXxWwVvUuTtSsRrQqPpOoNn'
const TEST_KEY = 'sk_test_4eC39HqLyjWDarjtT1zdp7dc'

describe('Hard Rule 4 — determinism (Rule 4 made executable)', () => {
  const cases: ReadonlyArray<{ label: string; input: string }> = [
    { label: 'empty string',           input: '' },
    { label: 'plain text, no secrets', input: 'plain text with no secrets' },
    { label: 'whitespace only',        input: '   \n\t   ' },
    { label: 'one live key inline',    input: `prefix ${LIVE_A} suffix` },
    { label: 'two live keys',          input: `${LIVE_A} and ${LIVE_B}` },
    { label: 'live + test mix',        input: `live=${LIVE_A} test=${TEST_KEY}` },
    { label: 'unicode + key',          input: `café — résumé — ${LIVE_A} — naïve` },
    { label: 'multi-line keys',        input: `${LIVE_A}\n${LIVE_B}\nline three` },
    { label: 'key at very start',      input: `${LIVE_A} trailing` },
    { label: 'key at very end',        input: `leading ${LIVE_A}` },
    { label: 'long prose mixed',       input: ('lorem '.repeat(50) + LIVE_A + ' '.repeat(20) + LIVE_B).trim() }
  ]

  describe('1000-call same-input stability per case', () => {
    for (const { label, input } of cases) {
      it(`${label}: identical output across 1000 calls`, () => {
        const expected = sanitize(input)
        for (let i = 0; i < 1000; i++) {
          expect(sanitize(input)).toBe(expected)
        }
      })
    }
  })

  it('cross-input interleaving does not bleed state: A and B outputs stay stable when calls are interleaved', () => {
    const A = `prefix ${LIVE_A} suffix`
    const B = `prefix ${LIVE_B} suffix`
    const expectedA = sanitize(A)
    const expectedB = sanitize(B)
    for (let i = 0; i < 500; i++) {
      expect(sanitize(A)).toBe(expectedA)
      expect(sanitize(B)).toBe(expectedB)
      expect(sanitize('')).toBe('')
      expect(sanitize(B)).toBe(expectedB)
      expect(sanitize(A)).toBe(expectedA)
    }
  })

  it('idempotent: sanitize(sanitize(x)) === sanitize(x) across all cases', () => {
    for (const { input } of cases) {
      const once = sanitize(input)
      const twice = sanitize(once)
      const thrice = sanitize(twice)
      expect(twice).toBe(once)
      expect(thrice).toBe(once)
    }
  })

  it('PATTERNS registry is frozen — sanitize calls cannot mutate the pattern list', () => {
    expect(Object.isFrozen(PATTERNS)).toBe(true)
    const lengthBefore = PATTERNS.length
    for (const { input } of cases) {
      sanitize(input)
    }
    expect(PATTERNS.length).toBe(lengthBefore)
    for (const pattern of PATTERNS) {
      expect(Object.isFrozen(pattern)).toBe(true)
    }
  })

  it('pattern matcher regexes carry the global flag — re-using them across calls is safe', () => {
    // RegExp.prototype.lastIndex is stateful when the /g flag is set AND
    // exec/test are used. String.prototype.replace resets lastIndex correctly,
    // but verify the contract: the matcher's .lastIndex returns to 0 after
    // each sanitize() call regardless of input.
    for (const { input } of cases) {
      sanitize(input)
      for (const pattern of PATTERNS) {
        // Threshold patterns have no shared matcher; their internal regexes
        // are covered by the regex-state rule in package-invariants.test.ts.
        if (pattern.kind !== 'regex') continue
        expect(pattern.matcher.lastIndex).toBe(0)
        expect(pattern.matcher.flags).toContain('g')
      }
    }
  })

  it('produces stable output across a 50-case generated corpus, 100 calls each', () => {
    const corpus: string[] = []
    for (let i = 0; i < 50; i++) {
      const prose = 'word '.repeat(i + 1)
      const keys = i % 3 === 0 ? '' : `${LIVE_A}${i % 2 === 0 ? ` ${LIVE_B}` : ''}`
      const trailing = i % 4 === 0 ? '' : ` and a ${TEST_KEY}`
      corpus.push(`${prose}${keys}${trailing}`)
    }

    for (const input of corpus) {
      const expected = sanitize(input)
      for (let i = 0; i < 100; i++) {
        expect(sanitize(input)).toBe(expected)
      }
    }
  })
})
