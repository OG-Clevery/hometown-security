import { describe, it, expect } from 'vitest'
import { openrouterApiKeyPattern } from './openrouter.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const PH = PLACEHOLDERS.OPENROUTER_KEY
const POSITIVES: readonly string[] = [
    'sk-or-v1-' + 'b'.repeat(40)
]
const NEGATIVES: readonly string[] = [
    'sk-or-short'
]

describe('openrouterApiKeyPattern', () => {
  it('has the spec name and placeholder', () => {
    expect(openrouterApiKeyPattern.name).toBe('openrouter.api_key')
    expect(openrouterApiKeyPattern.placeholder).toBe(PH)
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
