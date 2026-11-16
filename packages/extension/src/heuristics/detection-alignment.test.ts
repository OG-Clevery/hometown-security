// Step 2, Task 3: the extension's detection regexes follow the spec rules
// that core already uses (docs/specs/detection_patterns.md,
// "Placeholder-safe boundaries" and the bulk-email lookahead), so what opens
// the modal matches what "Remove sensitive data & paste" removes.
import { describe, it, expect } from 'vitest'
import { PATTERNS } from './patterns'
import { buildPreview } from './preview'

function scan(id: string, text: string): number {
  const p = PATTERNS.find((x) => x.id === id)
  if (!p) throw new Error(`no pattern ${id}`)
  return p.scan(text)
}

const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc_DEF-123'
const TWILIO = 'SK' + '0123456789abcdef'.repeat(2)
const emails = (n: number) => Array.from({ length: n }, (_, i) => `user${i}@example.com`)

describe('placeholder-safe boundaries', () => {
  const cases: ReadonlyArray<[string, string]> = [
    ['jwt', JWT],
    ['twilio-api-key', TWILIO],
    ['us-ssn', '123-45-6789'],
    ['credit-card', '4111111111111111'],
    ['us-routing', '021000021']
  ]

  for (const [id, value] of cases) {
    it(`${id}: still detected standalone and in prose`, () => {
      const context = id === 'us-routing' ? 'routing ' : ''
      expect(scan(id, `${context}${value}`)).toBe(1)
      expect(scan(id, `${context}see ${value}.`)).toBe(1)
    })

    it(`${id}: not detected right after a [REDACTED_*] placeholder`, () => {
      const context = id === 'us-routing' ? 'routing ' : ''
      expect(scan(id, `${context}[REDACTED_SECRET]${value}`)).toBe(0)
    })
  }

  it('preview follows the same boundaries', () => {
    expect(buildPreview(`x ${JWT}`)?.kind).toBe('JWT')
    expect(buildPreview(`[REDACTED_SECRET]${JWT}`)).toBeNull()
    expect(buildPreview('[REDACTED_SECRET]123-45-6789')).toBeNull()
  })
})

describe('bulk-email lookahead (E7)', () => {
  it('SSH remotes do not count', () => {
    const remotes = ['github.com', 'gitlab.example.com'].flatMap((h) =>
      Array.from({ length: 5 }, (_, i) => `git@${h}:org/repo${i}.git`)
    )
    expect(scan('bulk-email', remotes.join('\n'))).toBe(0)
  })

  it('email:password credential lists and YAML lines count', () => {
    expect(scan('bulk-email', emails(6).map((e) => `${e}:Hunter2pass`).join('\n'))).toBe(1)
    expect(scan('bulk-email', emails(5).map((e) => `${e}: admin`).join('\n'))).toBe(1)
  })

  it('plain lists still count; 4 emails do not', () => {
    expect(scan('bulk-email', emails(5).join(', '))).toBe(1)
    expect(scan('bulk-email', emails(4).join(', '))).toBe(0)
  })
})
