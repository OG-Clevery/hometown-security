import { describe, it, expect } from 'vitest'
import { googleApiKeyPattern } from './google.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const PH = PLACEHOLDERS.GOOGLE_API_KEY
const POSITIVES: readonly string[] = [
    'AIza' + 'a'.repeat(35),
    'AIzaSy' + 'B-_9'.repeat(8) + 'X'
]
const NEGATIVES: readonly string[] = [
    'AIza' + 'a'.repeat(20),
    'AIza'
]

describe('googleApiKeyPattern', () => {
  it('has the spec name and placeholder', () => {
    expect(googleApiKeyPattern.name).toBe('google.api_key')
    expect(googleApiKeyPattern.placeholder).toBe(PH)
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
