import { describe, it, expect } from 'vitest'
import { creditCardPattern } from './credit-card.js'
import { luhnValid } from './_luhn.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const PH = PLACEHOLDERS.CREDIT_CARD
// Card networks' published test numbers (Luhn-valid, not real accounts).
const VALID = ['4111111111111111', '5555555555554444', '378282246310005', '6011111111111117', '4222222222222']

describe('creditCardPattern', () => {
  it('has the spec name and placeholder', () => {
    expect(creditCardPattern.name).toBe('pii.credit_card')
    expect(creditCardPattern.placeholder).toBe(PH)
  })

  it('redacts Luhn-valid 13-19 digit runs', () => {
    for (const n of VALID) {
      expect(sanitize(n), n).toBe(PH)
      expect(sanitize(`card ${n} exp 12/29`), n).toBe(`card ${PH} exp 12/29`)
    }
  })

  it('leaves Luhn-failing runs untouched', () => {
    for (const n of ['4111111111111112', '1234567890123456']) {
      expect(sanitize(n), n).toBe(n)
    }
  })

  it('leaves runs outside 13-19 digits untouched', () => {
    for (const n of ['411111111111', '41111111111111111111']) {
      expect(sanitize(n), n).toBe(n)
    }
  })

  it('does not match inside a longer token or next to a placeholder', () => {
    for (const input of ['id4111111111111111', '4111111111111111x', '[REDACTED_EMAIL_LIST]4111111111111111']) {
      expect(sanitize(input), input).toBe(input)
    }
  })
})

describe('luhnValid', () => {
  it('accepts valid numbers and rejects invalid, empty and non-digit input', () => {
    expect(luhnValid('79927398713')).toBe(true)
    expect(luhnValid('79927398710')).toBe(false)
    expect(luhnValid('')).toBe(false)
    expect(luhnValid('4111-1111')).toBe(false)
  })
})
