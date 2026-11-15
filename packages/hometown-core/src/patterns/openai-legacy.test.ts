import { describe, it, expect } from 'vitest'
import { openaiLegacyKeyPattern } from './openai-legacy.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const PH = PLACEHOLDERS.OPENAI_KEY
const POSITIVES: readonly string[] = [
    'sk-' + 'A1b2'.repeat(12)
]
const NEGATIVES: readonly string[] = [
    'sk-' + 'a'.repeat(47),
    'sk_test_' + 'a'.repeat(48)
]

describe('openaiLegacyKeyPattern', () => {
  it('has the spec name and placeholder', () => {
    expect(openaiLegacyKeyPattern.name).toBe('openai.legacy_key')
    expect(openaiLegacyKeyPattern.placeholder).toBe(PH)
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

  it('matcher alone does not match inside other vendor sk- formats', () => {
    for (const other of [
      'sk-ant-' + 'a'.repeat(90),
      'sk-proj-' + 'a'.repeat(40),
      'sk-or-v1-' + 'a'.repeat(40),
      'sk_live_' + 'a'.repeat(48),
      'sk_test_' + 'a'.repeat(48)
    ]) {
      expect(other.match(openaiLegacyKeyPattern.matcher), other).toBeNull()
    }
  })
})
