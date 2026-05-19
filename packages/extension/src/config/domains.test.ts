import { describe, it, expect } from 'vitest'
import { AI_DOMAINS, PROTECTED_DOMAINS } from './domains'

describe('domains config', () => {
  it('AI_DOMAINS contains required AI tool entries', () => {
    expect(AI_DOMAINS).toContain('chat.openai.com')
    expect(AI_DOMAINS).toContain('claude.ai')
    expect(AI_DOMAINS).toContain('gemini.google.com')
    expect(AI_DOMAINS).toContain('perplexity.ai')
    expect(AI_DOMAINS).toContain('notion.so')
  })

  it('PROTECTED_DOMAINS contains required business entries', () => {
    expect(PROTECTED_DOMAINS).toContain('stripe.com')
    expect(PROTECTED_DOMAINS).toContain('quickbooks.intuit.com')
    expect(PROTECTED_DOMAINS).toContain('mail.google.com')
    expect(PROTECTED_DOMAINS).toContain('outlook.office.com')
    expect(PROTECTED_DOMAINS).toContain('salesforce.com')
  })

  it('domain lists are non-empty', () => {
    expect(AI_DOMAINS.length).toBeGreaterThan(0)
    expect(PROTECTED_DOMAINS.length).toBeGreaterThan(0)
  })
})
