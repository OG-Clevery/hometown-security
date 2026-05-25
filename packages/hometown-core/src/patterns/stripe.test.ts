import { describe, it, expect } from 'vitest'
import { stripeLiveKeyPattern } from './stripe.js'
import { PLACEHOLDERS } from '../placeholders.js'

describe('stripeLiveKeyPattern', () => {
  it('exposes a name matching the detection_patterns.md category', () => {
    expect(stripeLiveKeyPattern.name).toBe('stripe.live_key')
  })

  it('uses the STRIPE_KEY placeholder', () => {
    expect(stripeLiveKeyPattern.placeholder).toBe(PLACEHOLDERS.STRIPE_KEY)
  })

  describe('true positives', () => {
    it('matches a canonical Stripe live secret key', () => {
      const input = 'sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz'
      const matches = [...input.matchAll(stripeLiveKeyPattern.matcher)]
      expect(matches.length).toBe(1)
      expect(matches[0]?.[0]).toBe('sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz')
    })

    it('matches a Stripe live key embedded in prose', () => {
      const input = 'Use key sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz for prod'
      const matches = [...input.matchAll(stripeLiveKeyPattern.matcher)]
      expect(matches.length).toBe(1)
    })

    it('matches multiple Stripe live keys in one input', () => {
      const input = 'sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz and sk_live_99ZzYyXxWwVvUuTtSsRrQqPpOoNn'
      const matches = [...input.matchAll(stripeLiveKeyPattern.matcher)]
      expect(matches.length).toBe(2)
    })
  })

  describe('false positives (must NOT match)', () => {
    it('does NOT match a Stripe TEST secret key (sk_test_ is documented-safe)', () => {
      const input = 'sk_test_4eC39HqLyjWDarjtT1zdp7dc'
      expect([...input.matchAll(stripeLiveKeyPattern.matcher)]).toHaveLength(0)
    })

    it('does NOT match a Stripe TEST publishable key (pk_test_)', () => {
      const input = 'pk_test_TYooMQauvdEDq54NiTphI7jx'
      expect([...input.matchAll(stripeLiveKeyPattern.matcher)]).toHaveLength(0)
    })

    it('does not match a UUID', () => {
      const input = '550e8400-e29b-41d4-a716-446655440000'
      expect([...input.matchAll(stripeLiveKeyPattern.matcher)]).toHaveLength(0)
    })

    it('does not match a too-short sk_live_-prefixed string', () => {
      const input = 'sk_live_short' // only 5 chars after the prefix; spec requires 24+
      expect([...input.matchAll(stripeLiveKeyPattern.matcher)]).toHaveLength(0)
    })

    it('does not match prose mentioning "sk_live" without the underscore + 24-char body', () => {
      const input = 'the sk_live prefix is used for production keys'
      expect([...input.matchAll(stripeLiveKeyPattern.matcher)]).toHaveLength(0)
    })

    it('does not match a placeholder string from a prior sanitization', () => {
      const input = '[REDACTED_STRIPE_KEY]'
      expect([...input.matchAll(stripeLiveKeyPattern.matcher)]).toHaveLength(0)
    })
  })
})
