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

  it('does not count credentials inside placeholder-password DB URLs as emails', () => {
    const urls = Array.from({ length: 5 }, (_, i) => `postgres://user:pass@db${i}.example.com/prod`).join('\n')
    expect(sanitize(urls)).toBe(urls)
  })

  it('still matches mailto:, bracketed, quoted and labeled addresses', () => {
    const forms = ['mailto:a@x.com', '<b@x.com>', '"c@x.com"', 'email:d@x.com', '(e@x.com)']
    expect(sanitize(forms.join(' '))).toBe(
      ['mailto:', '<', '"', 'email:', '('].map((p, i) => p + PH + ['', '>', '"', '', ')'][i]).join(' ')
    )
  })
})
