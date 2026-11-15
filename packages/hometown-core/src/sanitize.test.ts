import { describe, it, expect } from 'vitest'
import { sanitize, applyPatterns } from './sanitize.js'
import type { RegexPattern, ThresholdPattern } from './patterns/index.js'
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

  describe('pattern kinds and strict mode (applyPatterns)', () => {
    const regexPlain: RegexPattern = Object.freeze({
      kind: 'regex',
      name: 'test.plain',
      matcher: /AAA\d{3}/g,
      placeholder: '[REDACTED_PLAIN]'
    })
    const regexReplacer: RegexPattern = Object.freeze({
      kind: 'regex',
      name: 'test.replacer',
      matcher: /(key=)(\w{6,})/g,
      placeholder: '[REDACTED_VALUE]',
      replace(match: string, groups: readonly string[]) {
        return groups[1] === 'public' ? match : `${groups[0] ?? ''}[REDACTED_VALUE]`
      }
    })
    const contextual: RegexPattern = Object.freeze({
      kind: 'regex',
      name: 'test.context',
      matcher: /\d{3}/g,
      placeholder: '[REDACTED_NEAR]',
      replace(match: string, _groups: readonly string[], ctx: { offset: number; input: string }) {
        return /near/.test(ctx.input.slice(Math.max(0, ctx.offset - 6), ctx.offset)) ? '[REDACTED_NEAR]' : match
      }
    })
    const strictOnly: RegexPattern = Object.freeze({
      kind: 'regex',
      name: 'test.strict',
      matcher: /BBB\d{3}/g,
      placeholder: '[REDACTED_STRICT]',
      strictOnly: true
    })
    const threshold: ThresholdPattern = Object.freeze({
      kind: 'threshold',
      name: 'test.threshold',
      placeholder: '[REDACTED_MANY]',
      apply: (text: string) => ((text.match(/\bx\b/g) ?? []).length >= 3 ? text.replace(/\bx\b/g, '[REDACTED_MANY]') : text)
    })

    it('applies a plain regex pattern', () => {
      expect(applyPatterns('a AAA123 b', [regexPlain])).toBe('a [REDACTED_PLAIN] b')
    })

    it('passes capture groups to a replacer, and a replacer can decline', () => {
      expect(applyPatterns('key=secret1 key=public', [regexReplacer])).toBe(
        'key=[REDACTED_VALUE] key=public'
      )
    })

    it('gives a replacer the match offset and the whole input', () => {
      expect(applyPatterns('near 123 far 456', [contextual])).toBe('near [REDACTED_NEAR] far 456')
    })

    it('skips strictOnly patterns by default and applies them with { strict: true }', () => {
      expect(applyPatterns('BBB123', [strictOnly])).toBe('BBB123')
      expect(applyPatterns('BBB123', [strictOnly], { strict: false })).toBe('BBB123')
      expect(applyPatterns('BBB123', [strictOnly], { strict: true })).toBe('[REDACTED_STRICT]')
    })

    it('runs threshold patterns over the whole text', () => {
      expect(applyPatterns('x y x', [threshold])).toBe('x y x')
      expect(applyPatterns('x y x z x', [threshold])).toBe(
        '[REDACTED_MANY] y [REDACTED_MANY] z [REDACTED_MANY]'
      )
    })

    it('honors registry order across kinds (earlier pattern wins)', () => {
      const greedy: RegexPattern = Object.freeze({
        kind: 'regex',
        name: 'test.greedy',
        matcher: /AAA\d+/g,
        placeholder: '[REDACTED_GREEDY]'
      })
      expect(applyPatterns('AAA123', [regexPlain, greedy])).toBe('[REDACTED_PLAIN]')
      expect(applyPatterns('AAA123', [greedy, regexPlain])).toBe('[REDACTED_GREEDY]')
    })

    it('sanitize() with { strict: true } is identical to default while no strict-only patterns match', () => {
      const input = 'Use sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz now'
      expect(sanitize(input, { strict: true })).toBe(sanitize(input))
    })
  })
})
