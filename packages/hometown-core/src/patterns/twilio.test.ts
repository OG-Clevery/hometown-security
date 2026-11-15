import { describe, it, expect } from 'vitest'
import { twilioApiKeySidPattern } from './twilio.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const PH = PLACEHOLDERS.TWILIO_KEY
const POSITIVES: readonly string[] = [
    'SK' + '0123456789abcdef'.repeat(2),
    'SK' + 'f'.repeat(32)
]
const NEGATIVES: readonly string[] = [
    'sk' + '0123456789abcdef'.repeat(2),
    'SK' + 'ABCDEF0123456789'.repeat(2),
    'SK' + 'a'.repeat(33),
    'x' + 'SK' + 'a'.repeat(32),
    '[REDACTED_SECRET]' + 'SK' + 'a'.repeat(32)
]

describe('twilioApiKeySidPattern', () => {
  it('has the spec name and placeholder', () => {
    expect(twilioApiKeySidPattern.name).toBe('twilio.api_key_sid')
    expect(twilioApiKeySidPattern.placeholder).toBe(PH)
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

  it('redacts a SID in key=value form and keeps the key', () => {
    expect(sanitize('sid=SK' + 'f'.repeat(32) + ' done')).toBe(`sid=${PH} done`)
  })
})
