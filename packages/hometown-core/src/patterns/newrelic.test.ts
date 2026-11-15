import { describe, it, expect } from 'vitest'
import { newRelicApiKeyPattern } from './newrelic.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const PH = PLACEHOLDERS.NEW_RELIC_KEY
const POSITIVES: readonly string[] = [
    'NRAK-' + 'A1'.repeat(13) + 'B'
]
const NEGATIVES: readonly string[] = [
    'NRAK-' + 'A'.repeat(10),
    'nrak-' + 'a'.repeat(27)
]

describe('newRelicApiKeyPattern', () => {
  it('has the spec name and placeholder', () => {
    expect(newRelicApiKeyPattern.name).toBe('newrelic.api_key')
    expect(newRelicApiKeyPattern.placeholder).toBe(PH)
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
