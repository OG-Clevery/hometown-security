// Contract tests for what "Remove sensitive data & paste" produces
// (docs/specs/testing_sanitization.md, S1-S10). Redaction is hometown-core's
// sanitize(); its own suite covers every pattern in depth. These pin the
// extension-facing behavior. Placeholders come from PLACEHOLDERS (never
// hard-coded; see hometown-core/src/placeholders.ts).
import { describe, it, expect } from 'vitest'
import { sanitize, PLACEHOLDERS as P } from '@hometown-security/hometown-core'

const ANTHROPIC_KEY = 'sk-ant-' + 'a'.repeat(90)
const GITHUB_PAT = 'ghp_' + 'a'.repeat(40)

describe('sanitize contract (S1-S10)', () => {
  it('S1: CSV structural integrity (key inside a row)', () => {
    expect(sanitize(`id,name,api_key,status\n1,Stephen,${ANTHROPIC_KEY},active`)).toBe(
      `id,name,api_key,status\n1,Stephen,${P.ANTHROPIC_KEY},active`
    )
  })

  it('S2: sentence boundary integrity (key in prose)', () => {
    expect(sanitize(`Please use key ${ANTHROPIC_KEY} to authenticate.`)).toBe(
      `Please use key ${P.ANTHROPIC_KEY} to authenticate.`
    )
  })

  it('S3: idempotency: already-redacted text returns unchanged', () => {
    const input = `Please use key ${P.ANTHROPIC_KEY} to authenticate.`
    expect(sanitize(input)).toBe(input)
    expect(sanitize(sanitize(input))).toBe(input)
  })

  it('S4: mixed content: key + bulk emails + prose preserved verbatim', () => {
    const input = `Send ${ANTHROPIC_KEY} to a@x.com, b@x.com, c@x.com, d@x.com, e@x.com tomorrow.`
    expect(sanitize(input)).toBe(`Send ${P.ANTHROPIC_KEY} to ${P.EMAIL_LIST} tomorrow.`)
  })

  it('S5: boundary positions (start, end, before punctuation)', () => {
    expect(sanitize(`${ANTHROPIC_KEY} and more`)).toBe(`${P.ANTHROPIC_KEY} and more`)
    expect(sanitize(`prefix ${ANTHROPIC_KEY}`)).toBe(`prefix ${P.ANTHROPIC_KEY}`)
    expect(sanitize(`use ${ANTHROPIC_KEY}.`)).toBe(`use ${P.ANTHROPIC_KEY}.`)
  })

  it('S6: unicode surroundings preserved exactly', () => {
    expect(sanitize(`这是 ${ANTHROPIC_KEY} 密钥`)).toBe(`这是 ${P.ANTHROPIC_KEY} 密钥`)
  })

  it('S7: multiple redactions in a single pass (key + GitHub PAT + SSN)', () => {
    expect(sanitize(`A: ${ANTHROPIC_KEY}. B: ${GITHUB_PAT}. SSN 123-45-6789.`)).toBe(
      `A: ${P.ANTHROPIC_KEY}. B: ${P.GITHUB_TOKEN}. SSN ${P.SSN}.`
    )
  })

  it('S8: markdown code fence delimiters preserved', () => {
    expect(sanitize('```\n' + ANTHROPIC_KEY + '\n```')).toBe('```\n' + P.ANTHROPIC_KEY + '\n```')
  })

  it('S9: SSN redaction in a sentence', () => {
    expect(sanitize('Customer SSN: 123-45-6789, please verify.')).toBe(
      `Customer SSN: ${P.SSN}, please verify.`
    )
  })

  it('S10: determinism: 100 identical calls return identical output', () => {
    const input = `key ${ANTHROPIC_KEY} ssn 123-45-6789`
    const first = sanitize(input)
    for (let i = 0; i < 100; i++) expect(sanitize(input)).toBe(first)
  })
})

describe('sanitize contract: categories the extension relied on', () => {
  it('PEM block, DB URL and vendor keys get their specific placeholders', () => {
    const pem = '-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEA\n-----END OPENSSH PRIVATE KEY-----'
    expect(sanitize(`before\n${pem}\nafter`)).toBe(`before\n${P.PRIVATE_KEY}\nafter`)
    expect(sanitize('DB=postgres://app:8X!s7zQwT9rPnM@db.prod:5432/main here')).toBe(`DB=${P.DB_URI} here`)
    expect(sanitize(`g=${'AIza' + 'a'.repeat(35)} n=${'npm_' + 'b'.repeat(36)}`)).toBe(
      `g=${P.GOOGLE_API_KEY} n=${P.NPM_TOKEN}`
    )
  })

  it('leaves .env.example placeholder DB URLs intact', () => {
    for (const input of [
      'DATABASE_URL=postgres://user:pass@localhost:5432/dev',
      'MONGO_URL=mongodb+srv://admin:<password>@cluster.mongodb.net'
    ]) {
      expect(sanitize(input)).toBe(input)
    }
  })
})
