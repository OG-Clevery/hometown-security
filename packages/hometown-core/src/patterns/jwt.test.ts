import { describe, it, expect } from 'vitest'
import { jwtPattern } from './jwt.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const PH = PLACEHOLDERS.JWT
const POSITIVES: readonly string[] = [
    'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U'
]
const NEGATIVES: readonly string[] = [
    'eyJhbGciOiJIUzI1NiJ9',
    'eyJhbGciOiJIUzI1NiJ9.notpayload.sig'
]

describe('jwtPattern', () => {
  it('has the spec name and placeholder', () => {
    expect(jwtPattern.name).toBe('jwt.generic')
    expect(jwtPattern.placeholder).toBe(PH)
  })

  it('redacts every positive, standalone and embedded in prose', () => {
    for (const p of POSITIVES) {
      expect(sanitize(p), p).toBe(PH)
      expect(sanitize(`use ${p} here`), p).toBe(`use ${PH} here`)
    }
  })

  it('redacts two occurrences in one input', () => {
    const p = POSITIVES[0] ?? ''
    expect(sanitize(`${p}\n${p}`)).toBe(`${PH}\n${PH}`)
  })

  it('leaves every negative untouched', () => {
    for (const n of NEGATIVES) {
      expect(sanitize(n), n).toBe(n)
    }
  })

  it('stays linear on 50 KB of eyJ runs (DoS guard)', () => {
    const adversarial = 'eyJ'.repeat(16_667)
    const start = performance.now()
    expect(sanitize(adversarial)).toBe(adversarial)
    expect(performance.now() - start).toBeLessThan(50)
  })

  it('does not match right after a placeholder (idempotency guard)', () => {
    const afterPlaceholder = '[REDACTED_GOOGLE_API_KEY]eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc'
    expect(sanitize(afterPlaceholder)).toBe(afterPlaceholder)
  })

  it('does not start a match mid-token', () => {
    const glued = 'xeyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc'
    expect(sanitize(glued)).toBe(glued)
  })
})
