import { describe, it, expect } from 'vitest'
import { sanitize } from './sanitize.js'
import { PLACEHOLDERS } from './placeholders.js'

const LIVE_KEY_A = 'sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz'
const LIVE_KEY_B = 'sk_live_99ZzYyXxWwVvUuTtSsRrQqPpOoNn'
const STRIPE_TEST_SECRET = 'sk_test_4eC39HqLyjWDarjtT1zdp7dc'

describe('sanitize()', () => {
  describe('basic redaction', () => {
    it('returns the input unchanged when no patterns match', () => {
      const input = 'hello world, nothing sensitive here'
      expect(sanitize(input)).toBe(input)
    })

    it('redacts a standalone Stripe live key', () => {
      expect(sanitize(LIVE_KEY_A)).toBe(PLACEHOLDERS.STRIPE_KEY)
    })

    it('redacts a Stripe live key embedded in prose', () => {
      const out = sanitize(`Use key ${LIVE_KEY_A} for prod`)
      expect(out).toBe(`Use key ${PLACEHOLDERS.STRIPE_KEY} for prod`)
    })

    it('redacts multiple Stripe live keys in one input', () => {
      const out = sanitize(`${LIVE_KEY_A} and ${LIVE_KEY_B}`)
      expect(out).toBe(`${PLACEHOLDERS.STRIPE_KEY} and ${PLACEHOLDERS.STRIPE_KEY}`)
    })

    it('does NOT redact a Stripe TEST key (documented-safe, must pass through)', () => {
      expect(sanitize(STRIPE_TEST_SECRET)).toBe(STRIPE_TEST_SECRET)
    })

    it('does NOT redact a UUID', () => {
      const input = '550e8400-e29b-41d4-a716-446655440000'
      expect(sanitize(input)).toBe(input)
    })
  })

  describe('execution-order contract', () => {
    it('preserves the non-secret prose around each match exactly', () => {
      const out = sanitize(`prefix ${LIVE_KEY_A} middle ${LIVE_KEY_B} suffix`)
      expect(out).toBe(
        `prefix ${PLACEHOLDERS.STRIPE_KEY} middle ${PLACEHOLDERS.STRIPE_KEY} suffix`
      )
    })

    it('idempotent: sanitize(sanitize(x)) === sanitize(x)', () => {
      const inputs = [
        'plain text',
        LIVE_KEY_A,
        `mixed ${LIVE_KEY_A} ${STRIPE_TEST_SECRET}`,
        `${LIVE_KEY_A}\n${LIVE_KEY_B}\n`,
        ''
      ]
      for (const input of inputs) {
        const once = sanitize(input)
        const twice = sanitize(once)
        expect(twice).toBe(once)
      }
    })

    it('passthrough: literal placeholder strings in input are not re-matched', () => {
      const input = `existing ${PLACEHOLDERS.STRIPE_KEY} survives`
      expect(sanitize(input)).toBe(input)
    })

    it('passthrough: a mix of literal placeholders and real keys redacts only the real keys', () => {
      const input = `prior ${PLACEHOLDERS.STRIPE_KEY}, new ${LIVE_KEY_A}`
      const expected = `prior ${PLACEHOLDERS.STRIPE_KEY}, new ${PLACEHOLDERS.STRIPE_KEY}`
      expect(sanitize(input)).toBe(expected)
    })
  })

  describe('API surface', () => {
    it('accepts an options argument (strict-mode plumbing exists even if no strict-only patterns yet)', () => {
      expect(sanitize('hello', { strict: true })).toBe('hello')
      expect(sanitize('hello', { strict: false })).toBe('hello')
      expect(sanitize('hello', {})).toBe('hello')
      expect(sanitize('hello')).toBe('hello')
    })

    it('is a pure function (calling repeatedly returns the same output)', () => {
      const first = sanitize(LIVE_KEY_A)
      const second = sanitize(LIVE_KEY_A)
      const third = sanitize(LIVE_KEY_A)
      expect(first).toBe(second)
      expect(second).toBe(third)
    })

    it('does not mutate the input string (strings are immutable in JS, but verify the API contract)', () => {
      sanitize(LIVE_KEY_A)
      expect(LIVE_KEY_A).toBe('sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz')
    })
  })

  describe('edge cases', () => {
    it('handles the empty string', () => {
      expect(sanitize('')).toBe('')
    })

    it('handles whitespace-only input', () => {
      expect(sanitize('   \n\t   ')).toBe('   \n\t   ')
    })

    it('handles a key at the very start of the input', () => {
      expect(sanitize(`${LIVE_KEY_A} trails`)).toBe(`${PLACEHOLDERS.STRIPE_KEY} trails`)
    })

    it('handles a key at the very end of the input', () => {
      expect(sanitize(`leads ${LIVE_KEY_A}`)).toBe(`leads ${PLACEHOLDERS.STRIPE_KEY}`)
    })
  })
})
