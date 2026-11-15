import { describe, it, expect } from 'vitest'
import { bulkEmailPattern } from './bulk-email.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const PH = PLACEHOLDERS.EMAIL_LIST
const emails = (n: number) => Array.from({ length: n }, (_, i) => `user${i}@example.com`)

describe('bulkEmailPattern', () => {
  it('has the spec name, placeholder and kind', () => {
    expect(bulkEmailPattern.name).toBe('pii.bulk_email')
    expect(bulkEmailPattern.placeholder).toBe(PH)
    expect(bulkEmailPattern.kind).toBe('threshold')
  })

  it('leaves 4 emails untouched', () => {
    const input = emails(4).join(', ')
    expect(sanitize(input)).toBe(input)
  })

  it('collapses a comma/semicolon list of 5+ into one placeholder', () => {
    expect(sanitize(`To: ${emails(5).join(', ')}`)).toBe(`To: ${PH}`)
    expect(sanitize(`To: ${emails(3).join('; ')}, ${emails(3).join(',')}`)).toBe(`To: ${PH}`)
  })

  it('replaces standalone emails one by one once the threshold is met', () => {
    expect(sanitize(emails(5).join('\n'))).toBe(Array(5).fill(PH).join('\n'))
  })

  it('does not count SSH remotes (approved lookahead)', () => {
    const remotes = Array.from({ length: 5 }, (_, i) => `git@github.com:org/repo${i}.git`).join('\n')
    expect(sanitize(remotes)).toBe(remotes)
  })

  it('a lone contact in prose is untouched', () => {
    const input = 'Questions? Write to help@example.com.'
    expect(sanitize(input)).toBe(input)
  })

  it('stays fast on adversarial input', () => {
    for (const input of ['a'.repeat(10_000), 'a@' + 'a.'.repeat(25_000), ('x@y ').repeat(12_000)]) {
      const start = performance.now()
      sanitize(input)
      expect(performance.now() - start).toBeLessThan(50)
    }
  })

  // OPEN (review S1): five .env.example-style URLs like
  // postgres://user:pass@db.example.com/prod count their "pass@db.example.com"
  // part as emails, so the URLs get mangled into [REDACTED_EMAIL_LIST].
  // Fixing this needs a start-boundary lookbehind on the email regex, which is
  // a pattern change awaiting founder approval.
  it.todo('does not count credentials inside placeholder-password DB URLs as emails')
})
