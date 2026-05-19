import { describe, it, expect } from 'vitest'
import { buildPreview } from './preview'

describe('buildPreview', () => {
  it('returns null for benign text', () => {
    expect(buildPreview('hello world, no secrets here')).toBeNull()
  })

  it('identifies and masks an Anthropic API key', () => {
    const key = 'sk-ant-' + 'a'.repeat(95)
    const p = buildPreview(`foo ${key} bar`)
    expect(p?.kind).toBe('Anthropic API key')
    expect(p?.masked).toContain('sk-ant')
    expect(p?.masked).toContain('•')
    expect(p?.masked).not.toContain(key)
  })

  it('masks a US SSN with a fixed canonical form', () => {
    const p = buildPreview('SSN: 123-45-6789')
    expect(p?.kind).toBe('US Social Security Number')
    expect(p?.masked).toBe('XXX-XX-XXXX')
  })

  it('masks a Luhn-valid credit card showing only the last 4', () => {
    const p = buildPreview('card: 4111111111111111')
    expect(p?.kind).toBe('Credit card number')
    expect(p?.masked).toBe('•••• •••• •••• 1111')
  })

  it('rejects a Luhn-invalid 16-digit number', () => {
    const p = buildPreview('cart total: 4111111111111112')
    expect(p).toBeNull()
  })

  it('keeps the last 4 chars of a long API key visible for identification', () => {
    const key = 'sk-ant-' + 'a'.repeat(91) + 'WXYZ'
    const p = buildPreview(key)
    expect(p?.masked.endsWith('WXYZ')).toBe(true)
  })
})
