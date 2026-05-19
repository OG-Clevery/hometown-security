import { describe, it, expect } from 'vitest'
import { score } from './score'

const ANTHROPIC_KEY = 'sk-ant-' + 'a'.repeat(90)
const OPENAI_LEGACY = 'sk-' + 'a'.repeat(48)
const AWS_ID = 'AKIA' + 'A'.repeat(16)

describe('heuristic scoring (H1–H13)', () => {
  // POSITIVE CASES

  it('H1: 5+ newline-separated emails → +3 (bulk-email once)', () => {
    const text = 'a@x.com\nb@x.com\nc@x.com\nd@x.com\ne@x.com'
    expect(score(text).total).toBe(3)
  })

  it('H2: Anthropic API key → +5', () => {
    expect(score('please review: ' + ANTHROPIC_KEY).total).toBe(5)
  })

  it('H3: OpenAI legacy key → +5', () => {
    expect(score('please review: ' + OPENAI_LEGACY).total).toBe(5)
  })

  it('H4: AWS access key → +5', () => {
    expect(score('access ' + AWS_ID).total).toBe(5)
  })

  it('H5: Anthropic + US routing near "wire" → +10', () => {
    const text = 'key ' + ANTHROPIC_KEY + '. Wire to routing 123456789.'
    expect(score(text).total).toBe(10)
  })

  // NEGATIVE CASES

  it('H6: random "sk-" prefix in prose → 0', () => {
    expect(score('please use sk-something-not-a-key here').total).toBe(0)
  })

  it('H7: Stripe test key → 0 (explicit exclusion)', () => {
    expect(score('sk_test_' + 'a'.repeat(24)).total).toBe(0)
  })

  it('H8: 4 emails (below bulk threshold) → 0', () => {
    expect(score('a@x.com,b@x.com,c@x.com,d@x.com').total).toBe(0)
  })

  it('H9: 40-char base64 with no AWS proximity → 0', () => {
    expect(score('random data: ' + 'Q'.repeat(40)).total).toBe(0)
  })

  // EDGE CASES

  it('H10: key inside markdown code fence → still detected (+5)', () => {
    expect(score('```\n' + ANTHROPIC_KEY + '\n```').total).toBe(5)
  })

  it('H11: key surrounded by non-ASCII unicode → still detected (+5)', () => {
    expect(score('这是 ' + ANTHROPIC_KEY + ' 密钥').total).toBe(5)
  })

  it('H12: 100 KB paste with embedded key completes within ~50 ms budget', () => {
    const text = 'x'.repeat(100000) + ANTHROPIC_KEY
    const start = performance.now()
    const result = score(text)
    const elapsed = performance.now() - start
    expect(result.total).toBe(5)
    expect(elapsed).toBeLessThan(50)
  })

  it('H13: 100 repeated calls on same input return identical score (determinism)', () => {
    // Anthropic key + SSN — orthogonal patterns (no proximity interference)
    const text = 'mixed: ' + ANTHROPIC_KEY + ' SSN 123-45-6789 here'
    const first = score(text)
    expect(first.total).toBe(10)
    for (let i = 0; i < 100; i++) {
      expect(score(text).total).toBe(first.total)
    }
  })
})
