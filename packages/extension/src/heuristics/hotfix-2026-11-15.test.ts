// Regression tests for the 2026-11-15 hotfixes (docs/specs/detection_patterns.md).
// Redaction assertions now run against hometown-core's sanitize() (Step 2).
//   1. JWT regex was quadratic on long `eyJ` runs (DoS in the paste handler)
//   2. Generic secret redaction left the tail of values longer than 256 chars
//   3. `AWS_SECRET_ACCESS_KEY=<40>` was never redacted (detected only weakly)
import { describe, it, expect } from 'vitest'
import { sanitize, PLACEHOLDERS as P } from '@hometown-security/hometown-core'
import { score } from './score'
import { buildPreview } from './preview'

const REAL_JWT =
  'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U'
const AWS_SECRET = 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY'
const BUDGET_MS = 50
const FRAME_MS = 16

function timed(fn: () => void): number {
  const start = performance.now()
  fn()
  return performance.now() - start
}

describe('hotfix 1: JWT regex is linear on adversarial input', () => {
  const adversarial = 'eyJ'.repeat(16_667) // ~50 KB, no dots

  it('sanitize() stays under budget and leaves the run untouched', () => {
    let out = ''
    expect(timed(() => (out = sanitize(adversarial)))).toBeLessThan(BUDGET_MS)
    expect(out).toBe(adversarial)
  })

  it('score() stays under budget', () => {
    expect(timed(() => score(adversarial))).toBeLessThan(BUDGET_MS)
  })

  it('buildPreview() stays under budget', () => {
    expect(timed(() => buildPreview(adversarial))).toBeLessThan(BUDGET_MS)
  })

  it('still redacts a real JWT', () => {
    expect(sanitize(`Authorization: Bearer ${REAL_JWT}`)).toBe(
      `Authorization: Bearer ${P.JWT}`
    )
  })

  it('still detects and previews a real JWT', () => {
    expect(score(`token ${REAL_JWT}`)).toBeGreaterThanOrEqual(3)
    expect(buildPreview(`x ${REAL_JWT}`)?.kind).toBe('JWT')
  })
})

describe('hotfix 2: generic secret redacts the whole value', () => {
  it('leaves no tail on a 300-char value', () => {
    const value = 'a'.repeat(296) + 'TAIL'
    expect(sanitize(`password=${value} done`)).toBe(`password=${P.SECRET} done`)
  })

  it('preserves quotes and prefix', () => {
    const value = 'b'.repeat(400)
    expect(sanitize(`api_key: "${value}"`)).toBe(`api_key: "${P.SECRET}"`)
  })

  it('leaves a 19-char value alone', () => {
    const input = 'token=' + 'c'.repeat(19)
    expect(sanitize(input)).toBe(input)
  })

  it('stays under budget on a single 50 KB value', () => {
    const input = 'secret=' + 'd'.repeat(50_000)
    expect(timed(() => sanitize(input))).toBeLessThan(BUDGET_MS)
  })
})

describe('hotfix 3: AWS_SECRET_ACCESS_KEY assignment', () => {
  it('redacts only the value, keeping key name and quotes', () => {
    expect(sanitize(`AWS_SECRET_ACCESS_KEY=${AWS_SECRET}`)).toBe(
      `AWS_SECRET_ACCESS_KEY=${P.AWS_SECRET}`
    )
    expect(sanitize(`aws_secret_access_key = "${AWS_SECRET}"`)).toBe(
      `aws_secret_access_key = "${P.AWS_SECRET}"`
    )
  })

  it('scores at the modal threshold on its own', () => {
    expect(score(`AWS_SECRET_ACCESS_KEY=${AWS_SECRET}`)).toBeGreaterThanOrEqual(5)
  })

  it('ignores 39- and 41-char values', () => {
    for (const v of [AWS_SECRET.slice(0, 39), AWS_SECRET + 'Z']) {
      const input = `AWS_SECRET_ACCESS_KEY=${v}`
      expect(sanitize(input)).toBe(input)
    }
  })

  it('is idempotent', () => {
    const once = sanitize(`AWS_SECRET_ACCESS_KEY=${AWS_SECRET}`)
    expect(sanitize(once)).toBe(once)
  })
})

describe('hotfix 4: plain PKCS#8 private keys', () => {
  const block = (type: string) =>
    `-----BEGIN ${type}-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASC\n-----END ${type}-----`

  for (const type of ['PRIVATE KEY', 'ENCRYPTED PRIVATE KEY', 'RSA PRIVATE KEY', 'OPENSSH PRIVATE KEY']) {
    it(`detects, previews and redacts "${type}"`, () => {
      const input = `here:\n${block(type)}\ndone`
      expect(score(input)).toBeGreaterThanOrEqual(5)
      expect(buildPreview(input)?.kind).toBe('Private key (PEM)')
      expect(sanitize(input)).toBe(`here:\n${P.PRIVATE_KEY}\ndone`)
    })
  }

  it('still ignores certificates', () => {
    const cert = block('CERTIFICATE')
    expect(sanitize(cert)).toBe(cert)
    expect(score(cert)).toBe(0)
  })

  it('stays linear on a long label', () => {
    const input = '-----BEGIN ' + 'A '.repeat(20_000) + 'X'
    expect(timed(() => sanitize(input))).toBeLessThan(BUDGET_MS)
  })
})

describe('hotfix 5: email regex start boundary', () => {
  const fit = (c: string) => c.repeat(Math.ceil(50_000 / c.length)).slice(0, 50_000)

  it('stays fast on long local-part runs (one-frame budget)', () => {
    for (const input of ['a@' + fit('a.').slice(2), fit('abc.def+'), ('a@' + 'a.'.repeat(5000)).repeat(5).slice(0, 50_000)]) {
      score(input) // warm-up
      sanitize(input)
      // One animation frame (CLAUDE.md §3a), not the looser 50 ms budget:
      // the unfixed regex took ~20-40 ms here, which 50 ms would not catch.
      expect(timed(() => score(input))).toBeLessThan(FRAME_MS)
      expect(timed(() => sanitize(input))).toBeLessThan(FRAME_MS)
    }
  })

  it('does not count placeholder-password DB URLs as emails', () => {
    const urls = Array.from({ length: 5 }, (_, i) => `postgres://user:pass@db${i}.example.com/prod`).join('\n')
    expect(sanitize(urls)).toBe(urls)
  })

  it('still collapses a normal list and matches mailto:', () => {
    expect(sanitize('To: a@x.com, b@x.com, c@x.com, d@x.com, mailto:e@x.com')).toBe(
      `To: ${P.EMAIL_LIST}, mailto:${P.EMAIL_LIST}`
    )
  })
})

describe('hotfix 6: AWS secret heuristic counts once', () => {
  const sha256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'

  it('two benign 40-char runs near "aws" stay under the modal threshold', () => {
    const inputs = [
      `aws build hashes:\n${sha256}\n${sha256.replace('e3', 'f4')}`,
      `aws s3 cp /var/data/${'Ab1/'.repeat(10)} /var/data/${'Cd2/'.repeat(10)}`,
      `aws blob ${'QUJD'.repeat(10)} and ${'REVG'.repeat(10)}`
    ]
    for (const input of inputs) {
      expect(score(input), input).toBeLessThan(5)
    }
  })

  it('real AWS credentials still reach the modal', () => {
    expect(score(`AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE\nAWS_SECRET_ACCESS_KEY=${AWS_SECRET}`)).toBeGreaterThanOrEqual(5)
    expect(score(`AWS_SECRET_ACCESS_KEY=${AWS_SECRET}`)).toBeGreaterThanOrEqual(5)
  })
})
