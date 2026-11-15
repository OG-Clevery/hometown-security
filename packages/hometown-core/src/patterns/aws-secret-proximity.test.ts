import { describe, it, expect } from 'vitest'
import { awsSecretProximityPattern } from './aws-secret-proximity.js'
import { passesStrictGate, shannonEntropy } from './_strict-gate.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const PH = PLACEHOLDERS.AWS_SECRET
const SECRET = 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY'
const SECRET2 = 'Zq8+Lm3/Np7Rt2Vx6Bc9Hd4Kf1Gs5Jw0Ty8Ue3Ia'
const strict = { strict: true } as const

describe('awsSecretProximityPattern', () => {
  it('has the spec name, placeholder, and is strict-only', () => {
    expect(awsSecretProximityPattern.name).toBe('aws.secret_proximity')
    expect(awsSecretProximityPattern.placeholder).toBe(PH)
    expect(awsSecretProximityPattern.strictOnly).toBe(true)
  })

  it('does nothing in default mode', () => {
    const input = `aws creds: ${SECRET}`
    expect(sanitize(input)).toBe(input)
  })

  it('redacts a gated 40-char token near "aws" in strict mode', () => {
    expect(sanitize(`aws creds: ${SECRET}`, strict)).toBe(`aws creds: ${PH}`)
    expect(sanitize(`${SECRET} <- that is the AWS secret`, strict)).toBe(`${PH} <- that is the AWS secret`)
  })

  it('uses AKIA as an anchor only when it is not already a placeholder', () => {
    // In sanitize(), the access key ID is redacted first, so the remaining
    // anchor must be a real word. With only a placeholder nearby, nothing fires.
    const input = `[REDACTED_AWS_KEY] ${SECRET}`
    expect(sanitize(input, strict)).toBe(input)
  })

  it('ignores tokens more than 200 chars from any anchor', () => {
    const input = `aws ${'x '.repeat(110)}${SECRET}`
    expect(sanitize(input, strict)).toBe(input)
  })

  it('never cuts a longer run (sha256, long paths)', () => {
    const sha256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
    const path = '/opt/aws/lib/' + 'Ab1/'.repeat(15)
    for (const input of [`aws ${sha256}`, `aws ${path}`]) {
      expect(sanitize(input, strict)).toBe(input)
    }
  })

  it('rejects candidates that fail the strict gate', () => {
    for (const weak of ['a'.repeat(40), '0123456789abcdef'.repeat(2) + '01234567', 'ABCD'.repeat(10)]) {
      const input = `aws ${weak}`
      expect(sanitize(input, strict)).toBe(input)
    }
  })

  it('"aws" inside another word is not an anchor', () => {
    const input = `laws ${SECRET}`
    expect(sanitize(input, strict)).toBe(input)
  })

  it('is idempotent when a redaction would otherwise pull a second candidate into range', () => {
    // SECRET2 starts 210 chars after "aws"; redacting SECRET (19 chars shorter)
    // would put it at 191 on pass 2 without the length adjustment.
    const filler = 'x'.repeat(210 - 4 - SECRET.length - 2)
    const input = `aws ${SECRET} ${filler} ${SECRET2}`
    expect(input.indexOf(SECRET2) - input.indexOf('aws')).toBe(210)
    const once = sanitize(input, strict)
    expect(once).toContain(SECRET2)
    expect(sanitize(once, strict)).toBe(once)
  })
})

describe('strict gate (design doc §6.3)', () => {
  it('passes a realistic secret', () => {
    expect(passesStrictGate(SECRET)).toBe(true)
    expect(shannonEntropy(SECRET)).toBeGreaterThanOrEqual(4)
  })

  it('rejects short, UUID, pure-hex, single-class and low-entropy strings', () => {
    expect(passesStrictGate('Ab1/'.repeat(4))).toBe(false)
    expect(passesStrictGate('3f2b9c1e-7a4d-4e8b-9c2a-1d5e6f7a8b9c')).toBe(false)
    expect(passesStrictGate('9fceb02d0ae598e95dc970b74767f19372d61af8')).toBe(false)
    expect(passesStrictGate('abcdefghijklmnopqrstuvwxyzabcdefghijklmn')).toBe(false)
    expect(passesStrictGate('aB'.repeat(20))).toBe(false)
  })
})
