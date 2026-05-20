import { describe, it, expect } from 'vitest'
import { sanitize } from './sanitize'

const ANTHROPIC_KEY = 'sk-ant-' + 'a'.repeat(90)
const GITHUB_PAT = 'ghp_' + 'a'.repeat(40)

describe('sanitize (S1–S10)', () => {
  it('S1: CSV structural integrity (key inside a row)', () => {
    const input = `id,name,api_key,status\n1,Stephen,${ANTHROPIC_KEY},active`
    const expected = `id,name,api_key,status\n1,Stephen,[REDACTED_API_KEY],active`
    expect(sanitize(input)).toBe(expected)
  })

  it('S2: sentence boundary integrity (key in prose)', () => {
    const input = `Please use key ${ANTHROPIC_KEY} to authenticate.`
    const expected = `Please use key [REDACTED_API_KEY] to authenticate.`
    expect(sanitize(input)).toBe(expected)
  })

  it('S3: idempotency — already-redacted text returns unchanged', () => {
    const input = 'Please use key [REDACTED_API_KEY] to authenticate.'
    expect(sanitize(input)).toBe(input)
    expect(sanitize(sanitize(input))).toBe(input)
  })

  it('S4: mixed content — API key + bulk emails + prose preserved verbatim', () => {
    const input = `Send ${ANTHROPIC_KEY} to a@x.com, b@x.com, c@x.com, d@x.com, e@x.com tomorrow.`
    const result = sanitize(input)
    expect(result).toBe(
      'Send [REDACTED_API_KEY] to [REDACTED_EMAIL_LIST] tomorrow.'
    )
  })

  it('S5a: key at start of string', () => {
    expect(sanitize(`${ANTHROPIC_KEY} and more`)).toBe(
      '[REDACTED_API_KEY] and more'
    )
  })

  it('S5b: key at end of string', () => {
    expect(sanitize(`prefix ${ANTHROPIC_KEY}`)).toBe(
      'prefix [REDACTED_API_KEY]'
    )
  })

  it('S5c: key followed by punctuation', () => {
    expect(sanitize(`use ${ANTHROPIC_KEY}.`)).toBe('use [REDACTED_API_KEY].')
  })

  it('S6: unicode surroundings preserved exactly', () => {
    const input = `这是 ${ANTHROPIC_KEY} 密钥`
    const expected = `这是 [REDACTED_API_KEY] 密钥`
    expect(sanitize(input)).toBe(expected)
  })

  it('S7: multiple redactions in single pass (key + github PAT + SSN)', () => {
    const input = `A: ${ANTHROPIC_KEY}. B: ${GITHUB_PAT}. SSN 123-45-6789.`
    const expected =
      'A: [REDACTED_API_KEY]. B: [REDACTED_API_KEY]. SSN [REDACTED_FINANCIAL_DATA].'
    expect(sanitize(input)).toBe(expected)
  })

  it('S8: markdown code fence delimiters preserved', () => {
    const input = '```\n' + ANTHROPIC_KEY + '\n```'
    const expected = '```\n[REDACTED_API_KEY]\n```'
    expect(sanitize(input)).toBe(expected)
  })

  it('S9: SSN redaction in sentence', () => {
    const input = 'Customer SSN: 123-45-6789, please verify.'
    const expected = 'Customer SSN: [REDACTED_FINANCIAL_DATA], please verify.'
    expect(sanitize(input)).toBe(expected)
  })

  it('S10: determinism — 100 identical calls return identical output', () => {
    const input = `key ${ANTHROPIC_KEY} ssn 123-45-6789`
    const first = sanitize(input)
    for (let i = 0; i < 100; i++) {
      expect(sanitize(input)).toBe(first)
    }
  })

  it('idempotent under repeated application (extra)', () => {
    const input = `mix: ${ANTHROPIC_KEY} + ${GITHUB_PAT}`
    const once = sanitize(input)
    const twice = sanitize(once)
    expect(twice).toBe(once)
  })
})

// Phase A sanitization — each new pattern must redact to [REDACTED_API_KEY]
// without disturbing surrounding structure.
describe('sanitize (Phase A patterns)', () => {
  it('redacts a Google API key', () => {
    const key = 'AIza' + 'a'.repeat(35)
    expect(sanitize(`google: ${key} end`)).toBe('google: [REDACTED_API_KEY] end')
  })

  it('redacts a Slack token', () => {
    expect(sanitize('xoxb-1234567890-AbCdEfGhIjKlMnOp here')).toBe(
      '[REDACTED_API_KEY] here'
    )
  })

  it('redacts an npm token', () => {
    expect(sanitize('npm_' + 'a'.repeat(36))).toBe('[REDACTED_API_KEY]')
  })

  it('redacts a SendGrid API key', () => {
    expect(sanitize(`SG.${'a'.repeat(22)}.${'b'.repeat(43)} ok`)).toBe(
      '[REDACTED_API_KEY] ok'
    )
  })

  it('redacts an entire PEM private key block (multi-line body included)', () => {
    const block =
      '-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEA...\nlines\n-----END OPENSSH PRIVATE KEY-----'
    expect(sanitize(`before\n${block}\nafter`)).toBe(
      'before\n[REDACTED_API_KEY]\nafter'
    )
  })

  it('redacts a DB connection string with a real-looking password', () => {
    expect(
      sanitize('DB=postgres://app:8X!s7zQwT9rPnM@db.prod:5432/main here')
    ).toBe('DB=[REDACTED_API_KEY] here')
  })

  it('LEAVES a placeholder DB connection string intact (no redaction)', () => {
    const input = 'DATABASE_URL=postgres://user:pass@localhost:5432/dev'
    expect(sanitize(input)).toBe(input)
  })

  it('LEAVES `<password>` placeholder DB string intact', () => {
    const input = 'MONGO_URL=mongodb+srv://admin:<password>@cluster.mongodb.net'
    expect(sanitize(input)).toBe(input)
  })

  it('redacts multiple Phase A tokens in one pass', () => {
    const google = 'AIza' + 'a'.repeat(35)
    const slack = 'xoxb-1234567890-' + 'A'.repeat(20)
    const npm = 'npm_' + 'b'.repeat(36)
    const input = `g=${google} s=${slack} n=${npm}`
    expect(sanitize(input)).toBe(
      'g=[REDACTED_API_KEY] s=[REDACTED_API_KEY] n=[REDACTED_API_KEY]'
    )
  })

  it('Phase A redactions are idempotent', () => {
    const google = 'AIza' + 'a'.repeat(35)
    const input = `key: ${google}`
    const once = sanitize(input)
    const twice = sanitize(once)
    expect(twice).toBe(once)
  })
})
