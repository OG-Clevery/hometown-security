import { describe, it, expect } from 'vitest'
import { sendgridApiKeyPattern } from './sendgrid.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const PH = PLACEHOLDERS.SENDGRID_KEY
const POSITIVES: readonly string[] = [
    'SG.' + 'a'.repeat(22) + '.' + 'b'.repeat(43)
]
const NEGATIVES: readonly string[] = [
    'SG.' + 'a'.repeat(21) + '.' + 'b'.repeat(43),
    'SG.short.value'
]

describe('sendgridApiKeyPattern', () => {
  it('has the spec name and placeholder', () => {
    expect(sendgridApiKeyPattern.name).toBe('sendgrid.api_key')
    expect(sendgridApiKeyPattern.placeholder).toBe(PH)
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
