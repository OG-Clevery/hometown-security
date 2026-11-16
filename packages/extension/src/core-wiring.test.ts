// Proves @hometown-security/hometown-core resolves under vitest (via the
// "hometown-source" export condition in vite.config.ts) without core's
// dist/ having been built. See docs/superpowers/plans/2026-11-15-extension-on-hometown-core.md E2.
import { describe, it, expect } from 'vitest'
import { sanitize, PLACEHOLDERS } from '@hometown-security/hometown-core'

describe('hometown-core wiring', () => {
  it('imports sanitize and PLACEHOLDERS from the workspace package', () => {
    expect(sanitize('key sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz')).toBe(`key ${PLACEHOLDERS.STRIPE_KEY}`)
  })
})
