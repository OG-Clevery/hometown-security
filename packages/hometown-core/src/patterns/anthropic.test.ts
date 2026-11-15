import { describe, it, expect } from 'vitest'
import { anthropicApiKeyPattern } from './anthropic.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const PH = PLACEHOLDERS.ANTHROPIC_KEY
const POSITIVES: readonly string[] = [
    'sk-ant-api03-' + 'a'.repeat(90),
    'sk-ant-' + 'Z9_-'.repeat(25)
]
const NEGATIVES: readonly string[] = [
    'sk-ant-' + 'a'.repeat(20),
    'the sk-ant- prefix'
]

describe('anthropicApiKeyPattern', () => {
  it('has the spec name and placeholder', () => {
    expect(anthropicApiKeyPattern.name).toBe('anthropic.api_key')
    expect(anthropicApiKeyPattern.placeholder).toBe(PH)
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
