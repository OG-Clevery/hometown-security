// Cross-category false-positive guards (core design doc §6.6). These inputs
// are benign shapes that some pattern might plausibly mis-fire on. Every one
// must pass through sanitize() unchanged, in default and strict mode.
// Extend this list whenever a pattern lands whose FP surface it touches.
import { describe, it, expect } from 'vitest'
import { sanitize } from './sanitize.js'

const BENIGN: ReadonlyArray<{ label: string; input: string }> = [
  { label: 'UUID v1', input: 'id 6ba7b810-9dad-11d1-80b4-00c04fd430c8 ok' },
  { label: 'UUID v4', input: 'id 3f2b9c1e-7a4d-4e8b-9c2a-1d5e6f7a8b9c ok' },
  { label: 'UUID v7', input: 'id 0190a6e2-8f3b-7c1d-9e2f-3a4b5c6d7e8f ok' },
  { label: 'git SHA-1', input: 'commit 9fceb02d0ae598e95dc970b74767f19372d61af8' },
  { label: 'sha256 digest', input: 'sha256:e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
  { label: 'lorem with numbers', input: 'Lorem ipsum 42 dolor 1999 sit 3.14159 amet, 2026-11-15, 10:45.' },
  { label: 'Stripe test secret key', input: 'sk_test_4eC39HqLyjWDarjtT1zdp7dc' },
  { label: 'Stripe test publishable key', input: 'pk_test_TYooMQauvdEDq54NiTphI7jx' },
  { label: 'PNG header base64', input: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==' },
  { label: 'PEM certificate header only', input: '-----BEGIN CERTIFICATE-----' }
]

describe('cross-category false-positive guards', () => {
  for (const { label, input } of BENIGN) {
    it(`${label}: unchanged (default)`, () => {
      expect(sanitize(input)).toBe(input)
    })
    it(`${label}: unchanged (strict)`, () => {
      expect(sanitize(input, { strict: true })).toBe(input)
    })
  }
})
