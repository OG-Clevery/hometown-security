// Step 2, E5 (revised after review): when the modal opens and the user picks
// "Remove sensitive data & paste", every detection signal that contributed
// to the score must be gone from the pasted text.
//
//   For every extension pattern with scan(text) > 0:  scan(sanitize(text)) === 0
//
// Exempt, with known-gap tables below:
//   csv-structure : a scoring-only signal; there is nothing to redact
//   aws-secret    : the loose proximity heuristic (+3, counted once). Core
//                   redacts it only in strict mode, which the consent path
//                   does not use (plan E4).
/// <reference types="vite/client" />

import { describe, it, expect } from 'vitest'
import { sanitize } from '@hometown-security/hometown-core'
import { PATTERNS } from './patterns'
import { score } from './score'

const EXEMPT = new Set(['csv-structure', 'aws-secret'])
const THRESHOLD = 5

const FIXTURES = import.meta.glob('./__fixtures__/*/*.txt', {
  query: '?raw',
  import: 'default',
  eager: true
}) as Record<string, string>

const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc_DEF-123'
const GENERIC = (n: number) => `api_key=${'k'.repeat(20)}${n}`
const CSV = Array.from({ length: 6 }, (_, i) => `r${i},a,b,c`).join('\n')

const INPUTS: ReadonlyArray<{ label: string; text: string }> = [
  ...Object.entries(FIXTURES).map(([path, text]) => ({ label: path.replace('./__fixtures__/', ''), text })),
  // Hotfix positives
  { label: 'JWT bearer', text: `Authorization: Bearer ${JWT}` },
  { label: 'long password', text: `password=${'a'.repeat(296)}TAIL done` },
  { label: 'AWS secret assignment', text: 'AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY' },
  { label: 'plain PKCS#8', text: '-----BEGIN PRIVATE KEY-----\nMIIEvQ==\n-----END PRIVATE KEY-----' },
  { label: 'credential list', text: Array.from({ length: 6 }, (_, i) => `u${i}@example.com:Hunter2pass`).join('\n') },
  // Sub-threshold combinations that cross the threshold together
  { label: 'JWT + generic', text: `${JWT}\n${GENERIC(1)}` },
  { label: 'generic x3', text: [1, 2, 3].map(GENERIC).join('\n') },
  { label: 'JWT + CSV', text: `${JWT}\n${CSV}` },
  // One of each weight-5 category, each on its own
  ...[
    'sk-ant-api03-' + 'a'.repeat(90),
    'sk-proj-' + 'a'.repeat(40),
    'sk-or-v1-' + 'b'.repeat(40),
    'sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz',
    'sk-' + 'A1b2'.repeat(12),
    'AKIAIOSFODNN7EXAMPLE',
    'ghp_' + 'a'.repeat(36),
    'AIza' + 'a'.repeat(35),
    'xoxb-1234567890-abcdefghij',
    'npm_' + 'a'.repeat(36),
    'pypi-AgEIcHlwaS5vcmc' + 'a'.repeat(50),
    'SG.' + 'a'.repeat(22) + '.' + 'b'.repeat(43),
    'SK' + 'f'.repeat(32),
    'sq0atp-' + 'a'.repeat(22),
    'NRAK-' + 'A1'.repeat(13) + 'B',
    'postgres://app:Xk9mPq2Lr@db.internal:5432/prod',
    'SSN 123-45-6789',
    'card 4111111111111111',
    'routing 021000021'
  ].map((text) => ({ label: text.slice(0, 24), text }))
]

describe('consent parity: every contributing signal is removed', () => {
  const opening = INPUTS.filter(({ text }) => score(text) >= THRESHOLD)

  it('the input table exercises the modal (sanity)', () => {
    expect(opening.length).toBeGreaterThanOrEqual(30)
  })

  for (const { label, text } of opening) {
    it(label, () => {
      const out = sanitize(text)
      for (const p of PATTERNS) {
        if (EXEMPT.has(p.id) || p.scan(text) === 0) continue
        expect(p.scan(out), `${p.id} survived sanitize()`).toBe(0)
      }
    })
  }
})

describe('consent parity: known gaps (exempt signals)', () => {
  it('aws-secret alone can no longer open the modal (E6), so it never leaves a no-op "Remove"', () => {
    const sha = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
    const text = `aws hashes ${sha} ${sha.replace('e3', 'f4')}`
    expect(score(text)).toBeLessThan(THRESHOLD)
  })

  it('csv-structure is never redacted (scoring-only)', () => {
    const p = PATTERNS.find((x) => x.id === 'csv-structure')
    expect(p?.scan(sanitize(CSV))).toBe(1)
  })
})
