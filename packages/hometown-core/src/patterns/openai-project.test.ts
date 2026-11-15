import { describe, it, expect } from 'vitest'
import { openaiProjectKeyPattern } from './openai-project.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const PH = PLACEHOLDERS.OPENAI_KEY
const POSITIVES: readonly string[] = [
    'sk-proj-' + 'a'.repeat(40),
    'sk-proj-Ab_-' + '9'.repeat(30)
]
const NEGATIVES: readonly string[] = [
    'sk-proj-abc',
    'sk-proj-'
]

describe('openaiProjectKeyPattern', () => {
  it('has the spec name and placeholder', () => {
    expect(openaiProjectKeyPattern.name).toBe('openai.project_key')
    expect(openaiProjectKeyPattern.placeholder).toBe(PH)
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
