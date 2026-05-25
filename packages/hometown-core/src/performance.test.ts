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
})
