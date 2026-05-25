import { describe, it, expect } from 'vitest'
import { PLACEHOLDERS } from './placeholders.js'

describe('PLACEHOLDERS', () => {
  it('exports a frozen object so consumers cannot mutate the constants at runtime', () => {
    expect(Object.isFrozen(PLACEHOLDERS)).toBe(true)
  })

  it('uses the [REDACTED_*] format with uppercase ASCII underscore-separated tokens only', () => {
    for (const value of Object.values(PLACEHOLDERS)) {
      expect(value).toMatch(/^\[REDACTED_[A-Z][A-Z0-9_]*\]$/)
    }
  })

  it('includes every canonical category from the design doc §6.4', () => {
    const required = [
      'AWS_KEY',
      'AWS_SECRET',
      'STRIPE_KEY',
      'GITHUB_TOKEN',
      'OPENAI_KEY',
      'ANTHROPIC_KEY',
      'OPENROUTER_KEY',
      'GOOGLE_API_KEY',
      'SLACK_TOKEN',
      'SSN',
      'CREDIT_CARD',
      'DB_URI',
      'SECRET'
    ] as const
    for (const key of required) {
      expect(PLACEHOLDERS).toHaveProperty(key)
    }
  })

  it('contains no per-match suffixes, no character counts, no length hints (entropy leak guard)', () => {
    for (const value of Object.values(PLACEHOLDERS)) {
      expect(value).not.toMatch(/\d/)
      expect(value).not.toMatch(/[a-z]/)
    }
  })
})
