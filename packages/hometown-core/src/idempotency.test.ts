// Idempotency harness: sanitize(sanitize(x)) === sanitize(x) is a TESTED
// property (see sanitize.ts). A placeholder inserted by one pattern can act
// as a boundary or anchor for another pattern on a second pass, so a single
// sample per category is not enough. Every ordered pair of categories is
// checked, joined by each separator, in default and strict mode.
//
// When a pattern is added to the registry, add one positive sample for it
// here. The "every registered pattern has a sample" test enforces that.
import { describe, it, expect } from 'vitest'
import { sanitize } from './sanitize.js'
import { PATTERNS } from './patterns/index.js'

/** One positive sample per registered pattern, keyed by pattern name. */
const SAMPLES: Readonly<Record<string, string>> = Object.freeze({
  'pii.bulk_email': 'a@x.com, b@x.com, c@x.com, d@x.com, e@x.com',
  'pii.us_routing': 'routing 021000021',
  'pii.credit_card': '4111111111111111',
  'pii.us_ssn': '123-45-6789',
  'aws.secret_proximity': 'aws creds: Zq8+Lm3/Np7Rt2Vx6Bc9Hd4Kf1Gs5Jw0Ty8Ue3Ia',
  'generic.secret_assignment': 'api_key=a1B2c3D4e5F6g7H8i9J0k',
  'aws.secret_assignment': 'AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
  'newrelic.api_key': 'NRAK-' + 'A1'.repeat(13) + 'B',
  'square.oauth': 'sq0atp-' + 'a'.repeat(22),
  'twilio.api_key_sid': 'SK' + '0123456789abcdef'.repeat(2),
  'sendgrid.api_key': 'SG.' + 'a'.repeat(22) + '.' + 'b'.repeat(43),
  'pypi.token': 'pypi-AgEIcHlwaS5vcmc' + 'a'.repeat(50),
  'npm.token': 'npm_' + 'a'.repeat(36),
  'slack.token': 'xoxb-' + '1234567890-abcdefghij',
  'google.api_key': 'AIza' + 'a'.repeat(35),
  'jwt.generic': 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U',
  'github.token': 'ghp_' + 'a'.repeat(36),
  'aws.access_key_id': 'AKIAIOSFODNN7EXAMPLE',
  'openai.legacy_key': 'sk-' + 'A1b2'.repeat(12),
  'openrouter.api_key': 'sk-or-v1-' + 'b'.repeat(40),
  'openai.project_key': 'sk-proj-' + 'a'.repeat(40),
  'anthropic.api_key': 'sk-ant-api03-' + 'a'.repeat(90),
  'pem.private_key_block': '-----BEGIN RSA PRIVATE KEY-----\nMIIEfakefake==\n-----END RSA PRIVATE KEY-----',
  'db.connection_string': 'postgres://app:Xk9mPq2Lr@db.internal:5432/prod',
  'stripe.live_key': 'sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz'
})

const SEPARATORS = ['', ' ', '\n', ','] as const
const MODES = [{ label: 'default', options: undefined }, { label: 'strict', options: { strict: true } }] as const

function assertIdempotent(input: string, options?: { strict: boolean }): void {
  const once = sanitize(input, options)
  const twice = sanitize(once, options)
  if (twice !== once) {
    // Surface the exact input on failure; toBe alone truncates long strings.
    expect({ input, once, twice }).toEqual({ input, once, twice: once })
  }
  expect(twice).toBe(once)
}

describe('idempotency harness', () => {
  it('every registered pattern has a sample', () => {
    for (const pattern of PATTERNS) {
      expect(SAMPLES, `missing sample for ${pattern.name}`).toHaveProperty(pattern.name)
    }
  })

  it('every sample is actually redacted by sanitize() in strict mode', () => {
    for (const [name, sample] of Object.entries(SAMPLES)) {
      expect(sanitize(sample, { strict: true }), name).not.toBe(sample)
    }
  })

  for (const { label, options } of MODES) {
    it(`${label}: each sample alone is idempotent`, () => {
      for (const sample of Object.values(SAMPLES)) assertIdempotent(sample, options)
    })

    it(`${label}: every ordered pair, every separator, is idempotent`, () => {
      const samples = Object.values(SAMPLES)
      for (const a of samples) {
        for (const b of samples) {
          for (const sep of SEPARATORS) assertIdempotent(`${a}${sep}${b}`, options)
        }
      }
    })

    it(`${label}: all samples together are idempotent`, () => {
      for (const sep of SEPARATORS) assertIdempotent(Object.values(SAMPLES).join(sep), options)
    })
  }
})
