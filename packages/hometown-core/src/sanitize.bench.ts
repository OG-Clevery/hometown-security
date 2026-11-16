import { bench, describe } from 'vitest'
import { sanitize } from './sanitize.js'

const chunk =
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit. ' +
  'Use key sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz for staging and ' +
  'sk_live_99ZzYyXxWwVvUuTtSsRrQqPpOoNn for prod. Other prose follows. '

const input50kb = chunk.repeat(Math.ceil(50_000 / chunk.length)).slice(0, 50_000)
const input1kb = chunk.repeat(Math.ceil(1_000 / chunk.length)).slice(0, 1_000)
const inputEmpty = ''

describe('sanitize() throughput', () => {
  bench('empty string', () => {
    sanitize(inputEmpty)
  })

  bench('1KB prose with embedded Stripe live keys', () => {
    sanitize(input1kb)
  })

  bench('50KB prose with embedded Stripe live keys', () => {
    sanitize(input50kb)
  })

  // Full-registry inputs. Design doc §6.5 target: <= 30 ms per 50 KB.
  const fit = (c: string) => c.repeat(Math.ceil(50_000 / c.length)).slice(0, 50_000)
  const mixed = fit(
    [
      '-----BEGIN PRIVATE KEY-----\nMIIEfake==\n-----END PRIVATE KEY-----',
      'postgres://app:Xk9mPq2Lr@db.internal:5432/prod',
      'sk-ant-api03-' + 'a'.repeat(90),
      'AKIAIOSFODNN7EXAMPLE',
      'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc_DEF-123',
      'AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
      'api_key=a1B2c3D4e5F6g7H8i9J0k',
      'aws creds: Zq8+Lm3/Np7Rt2Vx6Bc9Hd4Kf1Gs5Jw0Ty8Ue3Ia',
      'SSN 123-45-6789 card 4111111111111111 routing 021000021',
      'a@x.com, b@x.com, c@x.com, d@x.com, e@x.com'
    ].join(' lorem ipsum\n') + '\n'
  )

  bench('50KB mixed: every category', () => {
    sanitize(mixed)
  })

  bench('50KB mixed: every category, strict', () => {
    sanitize(mixed, { strict: true })
  })

  bench('50KB adversarial: eyJ runs', () => {
    sanitize(fit('eyJ'))
  })

  bench('50KB adversarial: a@a.a.a...', () => {
    sanitize('a@' + fit('a.').slice(2))
  })

  bench('50KB adversarial: base64-ish near aws, strict', () => {
    sanitize('aws ' + fit('Ab1/+='), { strict: true })
  })
})
