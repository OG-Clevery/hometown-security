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
})
