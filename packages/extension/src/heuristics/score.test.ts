import { describe, it, expect } from 'vitest'
import { score } from './score'

const ANTHROPIC_KEY = 'sk-ant-' + 'a'.repeat(90)
const OPENAI_LEGACY = 'sk-' + 'a'.repeat(48)
const AWS_ID = 'AKIA' + 'A'.repeat(16)

describe('heuristic scoring (H1–H13)', () => {
  // POSITIVE CASES

  it('H1: 5+ newline-separated emails → +3 (bulk-email once)', () => {
    const text = 'a@x.com\nb@x.com\nc@x.com\nd@x.com\ne@x.com'
    expect(score(text)).toBe(3)
  })

  it('H2: Anthropic API key → +5', () => {
    expect(score('please review: ' + ANTHROPIC_KEY)).toBe(5)
  })

  it('H3: OpenAI legacy key → +5', () => {
    expect(score('please review: ' + OPENAI_LEGACY)).toBe(5)
  })

  it('H4: AWS access key → +5', () => {
    expect(score('access ' + AWS_ID)).toBe(5)
  })

  it('H5: Anthropic + US routing near "wire" → +10', () => {
    const text = 'key ' + ANTHROPIC_KEY + '. Wire to routing 123456789.'
    expect(score(text)).toBe(10)
  })

  // NEGATIVE CASES

  it('H6: random "sk-" prefix in prose → 0', () => {
    expect(score('please use sk-something-not-a-key here')).toBe(0)
  })

  it('H7: Stripe test key → 0 (explicit exclusion)', () => {
    expect(score('sk_test_' + 'a'.repeat(24))).toBe(0)
  })

  it('H8: 4 emails (below bulk threshold) → 0', () => {
    expect(score('a@x.com,b@x.com,c@x.com,d@x.com')).toBe(0)
  })

  it('H9: 40-char base64 with no AWS proximity → 0', () => {
    expect(score('random data: ' + 'Q'.repeat(40))).toBe(0)
  })

  // EDGE CASES

  it('H10: key inside markdown code fence → still detected (+5)', () => {
    expect(score('```\n' + ANTHROPIC_KEY + '\n```')).toBe(5)
  })

  it('H11: key surrounded by non-ASCII unicode → still detected (+5)', () => {
    expect(score('这是 ' + ANTHROPIC_KEY + ' 密钥')).toBe(5)
  })

  it('H12: 100 KB paste with embedded key completes within ~50 ms budget', () => {
    const text = 'x'.repeat(100000) + ANTHROPIC_KEY
    const start = performance.now()
    const result = score(text)
    const elapsed = performance.now() - start
    expect(result).toBe(5)
    expect(elapsed).toBeLessThan(50)
  })

  it('H13: 100 repeated calls on same input return identical score (determinism)', () => {
    // Anthropic key + SSN — orthogonal patterns (no proximity interference)
    const text = 'mixed: ' + ANTHROPIC_KEY + ' SSN 123-45-6789 here'
    const first = score(text)
    expect(first).toBe(10)
    for (let i = 0; i < 100; i++) {
      expect(score(text)).toBe(first)
    }
  })
})

// Phase A vendor + crypto + DB pattern expansion. Each pattern: one
// positive (synthetic real-shape match → +5) and at least one negative
// (placeholder, prose mention, or near-miss → 0).
describe('Phase A patterns (H14–H23)', () => {
  it('H14a: Google API key (AIza prefix + 35 chars) → +5', () => {
    const key = 'AIza' + 'a'.repeat(35)
    expect(score(`google_key=${key}`)).toBe(5)
  })
  it('H14b: AIza in prose without full key → 0', () => {
    expect(score('Google API keys start with the prefix AIza followed by 35 characters.')).toBe(0)
  })

  it('H15a: Slack bot token (xoxb-) → +5', () => {
    expect(score('Slack: xoxb-1234567890-AbCdEfGhIjKlMnOp')).toBe(5)
  })
  it('H15b: Slack prefix in prose, no payload → 0', () => {
    expect(score('Slack tokens use prefixes like xoxp- or xoxb-')).toBe(0)
  })

  it('H16a: npm token (npm_ + 36 chars) → +5', () => {
    expect(score('npm_' + 'a'.repeat(36))).toBe(5)
  })
  it('H16b: npm_ with under-length payload → 0', () => {
    expect(score('see npm_xyz for example')).toBe(0)
  })

  it('H17a: PyPI token (pypi-AgE + 50 chars) → +5', () => {
    expect(score('pypi-AgE' + 'a'.repeat(50))).toBe(5)
  })
  it('H17b: pypi- without AgE marker → 0', () => {
    expect(score('see pypi-config for details')).toBe(0)
  })

  it('H18a: SendGrid API key (SG.X.Y) → +5', () => {
    expect(score('SG.' + 'a'.repeat(22) + '.' + 'b'.repeat(43))).toBe(5)
  })
  it('H18b: SG. without full structure → 0', () => {
    expect(score('SG.short.short')).toBe(0)
  })

  it('H19a: Twilio API key (SK + 32 hex) → +5', () => {
    expect(score('twilio: SK' + '0123456789abcdef'.repeat(2))).toBe(5)
  })
  it('H19b: lowercase sk + 32 hex → 0 (case-sensitive on the prefix)', () => {
    expect(score('sk' + '0123456789abcdef'.repeat(2))).toBe(0)
  })

  it('H20a: Square OAuth access token (sq0atp- + 22) → +5', () => {
    expect(score('square: sq0atp-' + 'a'.repeat(22))).toBe(5)
  })
  it('H20b: sq0xxx- (not atp/csp) → 0', () => {
    expect(score('sq0foo-' + 'a'.repeat(22))).toBe(0)
  })

  it('H21a: New Relic API key (NRAK- + 27 uppercase/digits) → +5', () => {
    expect(score('NRAK-ABCDEFGHIJKLMNOPQRSTUVWXY01')).toBe(5)
  })
  it('H21b: NRAK- with lowercase → 0', () => {
    expect(score('NRAK-abcdefghijklmnopqrstuvwxy01')).toBe(0)
  })

  it('H22a: PEM private key block (OPENSSH) → +5', () => {
    const block = '-----BEGIN OPENSSH PRIVATE KEY-----\nbody\n-----END OPENSSH PRIVATE KEY-----'
    expect(score(block)).toBe(5)
  })
  it('H22b: BEGIN CERTIFICATE block (not a private key) → 0', () => {
    expect(score('-----BEGIN CERTIFICATE-----\nMIIB...\n-----END CERTIFICATE-----')).toBe(0)
  })
  it('H22c: PGP private key block → +5', () => {
    expect(score('-----BEGIN PGP PRIVATE KEY BLOCK-----\nbody\n-----END PGP PRIVATE KEY BLOCK-----')).toBe(5)
  })

  it('H23a: postgres URL with real-looking password → +5', () => {
    expect(score('DATABASE_URL=postgres://app:8X!s7zQwT9rPnM@db.prod:5432/main')).toBe(5)
  })
  it('H23b: postgres URL with `pass` placeholder → 0', () => {
    expect(score('postgres://user:pass@localhost:5432/dev')).toBe(0)
  })
  it('H23c: postgres URL with `<password>` placeholder → 0', () => {
    expect(score('postgres://user:<password>@host:5432/db')).toBe(0)
  })
  it('H23d: postgres URL with `${DB_PASSWORD}` shell substitution → 0', () => {
    expect(score('postgres://user:${DB_PASSWORD}@host:5432/db')).toBe(0)
  })
  it('H23e: mongodb+srv with real-looking password → +5', () => {
    expect(score('mongodb+srv://admin:Tk9aH7sZ2vBnQp@cluster0.mongodb.net/main')).toBe(5)
  })
  it('H23f: connection string without credentials → 0', () => {
    expect(score('postgres://db.prod.example.com:5432/main')).toBe(0)
  })
})
