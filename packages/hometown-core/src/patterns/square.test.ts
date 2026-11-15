import { describe, it, expect } from 'vitest'
import { squareOauthPattern } from './square.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const PH = PLACEHOLDERS.SQUARE_TOKEN
const POSITIVES: readonly string[] = [
    'sq0atp-' + 'a'.repeat(22),
    'sq0csp-' + 'b'.repeat(43)
]
const NEGATIVES: readonly string[] = [
    'sq0foo-' + 'a'.repeat(22),
    'sq0atp-' + 'a'.repeat(21)
]

describe('squareOauthPattern', () => {
  it('has the spec name and placeholder', () => {
    expect(squareOauthPattern.name).toBe('square.oauth')
    expect(squareOauthPattern.placeholder).toBe(PH)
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
})
