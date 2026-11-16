import { describe, it, expect } from 'vitest'
import { sanitize } from './sanitize.js'

describe('performance: bounded latency on realistic inputs', () => {
  it('processes a 50KB input with embedded secrets in under 50ms', () => {
    const chunk =
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit. ' +
      'Use key sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz for staging and ' +
      'sk_live_99ZzYyXxWwVvUuTtSsRrQqPpOoNn for prod. Other prose follows. '
    const input = chunk.repeat(Math.ceil(50_000 / chunk.length)).slice(0, 50_000)
    expect(input.length).toBe(50_000)

    const start = performance.now()
    const out = sanitize(input)
    const elapsed = performance.now() - start

    expect(out).not.toBe(input) // some redactions happened
    expect(elapsed).toBeLessThan(50)
  })

  it('processes a 50KB input with zero secrets in under 50ms (no-op path)', () => {
    const input = 'Lorem ipsum dolor sit amet. '.repeat(Math.ceil(50_000 / 28)).slice(0, 50_000)
    expect(input.length).toBe(50_000)

    const start = performance.now()
    const out = sanitize(input)
    const elapsed = performance.now() - start

    expect(out).toBe(input)
    expect(elapsed).toBeLessThan(50)
  })

  describe('full registry, mixed and adversarial 50 KB inputs (< 50 ms each)', () => {
    const fit = (chunk: string) => chunk.repeat(Math.ceil(50_000 / chunk.length)).slice(0, 50_000)
    const MIXED_CHUNK = [
      '-----BEGIN PRIVATE KEY-----\nMIIEfake==\n-----END PRIVATE KEY-----',
      'postgres://app:Xk9mPq2Lr@db.internal:5432/prod',
      'sk-ant-api03-' + 'a'.repeat(90),
      'sk-proj-' + 'a'.repeat(40),
      'sk-or-v1-' + 'b'.repeat(40),
      'sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz',
      'sk-' + 'A1b2'.repeat(12),
      'AKIAIOSFODNN7EXAMPLE',
      'ghp_' + 'a'.repeat(36),
      'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc_DEF-123',
      'AIza' + 'a'.repeat(35),
      'xoxb-1234567890-abcdefghij',
      'npm_' + 'a'.repeat(36),
      'pypi-AgEIcHlwaS5vcmc' + 'a'.repeat(50),
      'SG.' + 'a'.repeat(22) + '.' + 'b'.repeat(43),
      'SK' + 'f'.repeat(32),
      'sq0atp-' + 'a'.repeat(22),
      'NRAK-' + 'A1'.repeat(13) + 'B',
      'AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
      'api_key=a1B2c3D4e5F6g7H8i9J0k',
      'aws creds: Zq8+Lm3/Np7Rt2Vx6Bc9Hd4Kf1Gs5Jw0Ty8Ue3Ia',
      'SSN 123-45-6789',
      'card 4111111111111111',
      'routing 021000021',
      'a@x.com, b@x.com, c@x.com, d@x.com, e@x.com'
    ].join(' lorem ipsum\n') + '\n'

    const CASES: ReadonlyArray<{ label: string; input: string; strict?: boolean }> = [
      { label: 'one of every category', input: fit(MIXED_CHUNK) },
      { label: 'one of every category, strict', input: fit(MIXED_CHUNK), strict: true },
      { label: 'eyJ runs (JWT DoS guard)', input: fit('eyJ') },
      { label: 'a@a.a.a... (email backtracking)', input: 'a@' + fit('a.').slice(2) },
      { label: 'secret= + 19-char values', input: fit('secret=' + 'a'.repeat(19) + ' ') },
      { label: 'one 50 KB generic-secret value', input: 'token=' + 'a'.repeat(50_000 - 6) },
      { label: 'long alphanumeric run', input: fit('aB3') },
      { label: 'long alphanumeric run, strict', input: fit('aB3'), strict: true },
      { label: 'many 9-digit numbers near a keyword', input: 'routing ' + fit('123456789 ') },
      { label: 'base64-ish run near aws, strict', input: 'aws ' + fit('Ab1/+='), strict: true },
      { label: 'many @ without dots', input: fit('x@y ') }
    ]

    for (const { label, input, strict } of CASES) {
      it(label, () => {
        const options = strict === true ? { strict: true } : undefined
        sanitize(input, options) // warm-up (JIT), mirrors the bench
        const start = performance.now()
        sanitize(input, options)
        expect(performance.now() - start).toBeLessThan(50)
      })
    }
  })
})
