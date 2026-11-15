import { describe, it, expect } from 'vitest'
import { usSsnPattern } from './ssn.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const PH = PLACEHOLDERS.SSN

describe('usSsnPattern', () => {
  it('has the spec name and placeholder', () => {
    expect(usSsnPattern.name).toBe('pii.us_ssn')
    expect(usSsnPattern.placeholder).toBe(PH)
  })

  it('redacts SSNs standalone, in prose, and in CSV', () => {
    expect(sanitize('123-45-6789')).toBe(PH)
    expect(sanitize('SSN: 123-45-6789.')).toBe(`SSN: ${PH}.`)
    expect(sanitize('Jane,123-45-6789,TX')).toBe(`Jane,${PH},TX`)
  })

  it('leaves phone numbers and longer digit groups untouched', () => {
    for (const input of ['555-1234', '(512) 555-0100', '512-555-0100', '1123-45-6789', '123-45-67890', 'x123-45-6789']) {
      expect(sanitize(input), input).toBe(input)
    }
  })

  it('does not match next to a placeholder (idempotency guard)', () => {
    const input = '[REDACTED_EMAIL_LIST]123-45-6789'
    expect(sanitize(input)).toBe(input)
  })
})
