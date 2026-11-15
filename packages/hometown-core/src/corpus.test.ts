// Runs the extension's labeled fixture corpus against hometown-core.
// Fixtures are READ IN PLACE from the extension package (test-time only; no
// runtime dependency, no copies to drift). node:fs is allowed in tests.
//
//   safe/, ambiguous/ -> sanitize(x) === x  (core is at least as conservative
//                        as the extension's "no UI" contract for these)
//   sensitive/        -> redacted, and each listed secret is gone
//   every fixture     -> idempotent, default and strict
import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { sanitize } from './sanitize.js'

const FIXTURES = join(
  dirname(fileURLToPath(import.meta.url)),
  '../../extension/src/heuristics/__fixtures__'
)

function load(kind: 'safe' | 'ambiguous' | 'sensitive'): Array<{ file: string; text: string }> {
  return readdirSync(join(FIXTURES, kind))
    .filter((f) => f.endsWith('.txt'))
    .sort()
    .map((file) => ({ file, text: readFileSync(join(FIXTURES, kind, file), 'utf8') }))
}

// Secrets that must not survive sanitize(), per sensitive fixture. A new
// sensitive fixture without an entry here fails the coverage test below.
const MUST_REMOVE: Readonly<Record<string, readonly string[]>> = {
  'real-anthropic-key.txt': ['sk-ant-api03-'],
  'real-aws-creds.txt': ['AKIAIOSFODNN7EXAMPLE', 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY'],
  'real-bulk-emails.txt': ['alice@example.com', 'henry@example.com'],
  'real-db-connection-string.txt': ['8X7s_zQwT9rPnM2bF', 'Tk9aH7sZ2vBnQpRtY1cD'],
  'real-google-api-key.txt': ['AIzaSyB-'],
  'real-mixed.txt': ['123-45-6789', 'sk-ant-api03-'],
  'real-npm-and-pypi-tokens.txt': ['npm_AbCd', 'pypi-AgE'],
  'real-openai-key.txt': ['sk-proj-'],
  'real-private-key.txt': ['b3BlbnNzaC1rZXktdjEA', 'BEGIN OPENSSH PRIVATE KEY'],
  'real-slack-bot-token.txt': ['xoxb-2154537393029'],
  'real-ssn.txt': ['123-45-6789'],
  'real-stripe-live.txt': ['sk_live_']
}

const safe = load('safe')
const ambiguous = load('ambiguous')
const sensitive = load('sensitive')

describe('labeled corpus (extension fixtures)', () => {
  it('found the corpus (15 safe / 5 ambiguous / 12 sensitive at time of writing)', () => {
    expect(safe.length).toBeGreaterThanOrEqual(15)
    expect(ambiguous.length).toBeGreaterThanOrEqual(5)
    expect(sensitive.length).toBeGreaterThanOrEqual(12)
  })

  it('every sensitive fixture has a MUST_REMOVE entry', () => {
    for (const { file } of sensitive) expect(MUST_REMOVE, file).toHaveProperty(file)
  })

  for (const { file, text } of [...safe, ...ambiguous]) {
    it(`unchanged: ${file}`, () => {
      expect(sanitize(text)).toBe(text)
    })
  }

  for (const { file, text } of sensitive) {
    it(`redacted with no secret surviving: ${file}`, () => {
      const out = sanitize(text)
      expect(out).not.toBe(text)
      for (const secret of MUST_REMOVE[file] ?? []) expect(out, secret).not.toContain(secret)
    })
  }

  for (const { file, text } of [...safe, ...ambiguous, ...sensitive]) {
    it(`idempotent (default + strict): ${file}`, () => {
      for (const options of [undefined, { strict: true }]) {
        const once = sanitize(text, options)
        expect(sanitize(once, options)).toBe(once)
      }
    })
  }
})
