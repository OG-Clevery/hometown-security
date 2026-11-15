import { describe, it, expect } from 'vitest'
import { genericSecretAssignmentPattern } from './generic-secret.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const PH = PLACEHOLDERS.SECRET

describe('genericSecretAssignmentPattern', () => {
  it('has the spec name and placeholder', () => {
    expect(genericSecretAssignmentPattern.name).toBe('generic.secret_assignment')
    expect(genericSecretAssignmentPattern.placeholder).toBe(PH)
  })

  it('redacts the value for each keyword, keeping key, separator and quotes', () => {
    const v = 'a1B2c3D4e5F6g7H8i9J0k'
    expect(sanitize(`api_key=${v}`)).toBe(`api_key=${PH}`)
    expect(sanitize(`API-KEY: "${v}"`)).toBe(`API-KEY: "${PH}"`)
    expect(sanitize(`apikey = '${v}'`)).toBe(`apikey = '${PH}'`)
    expect(sanitize(`secret=${v}`)).toBe(`secret=${PH}`)
    expect(sanitize(`TOKEN: ${v}`)).toBe(`TOKEN: ${PH}`)
    expect(sanitize(`password = ${v};`)).toBe(`password = ${PH};`)
  })

  it('redacts a 300-char value with no tail left', () => {
    const value = 'a'.repeat(296) + 'TAIL'
    expect(sanitize(`password=${value} rest`)).toBe(`password=${PH} rest`)
  })

  it('a vendor key in an assignment keeps its vendor placeholder (ordering)', () => {
    const anthropic = 'sk-ant-' + 'a'.repeat(90)
    expect(sanitize(`api_key="${anthropic}"`)).toBe(`api_key="${PLACEHOLDERS.ANTHROPIC_KEY}"`)
  })

  it('leaves values of 19 chars or fewer untouched', () => {
    for (const input of ['token=' + 'c'.repeat(19), 'password=hunter2', 'secret: short']) {
      expect(sanitize(input)).toBe(input)
    }
  })

  it('leaves prose mentioning the keywords untouched', () => {
    const prose = 'Rotate your API key and secret regularly; never share a password.'
    expect(sanitize(prose)).toBe(prose)
  })

  it('stays linear on adversarial input', () => {
    const cases = [('secret=' + 'a'.repeat(19) + ' ').repeat(1900), 'token=' + 'a'.repeat(50_000)]
    for (const input of cases) {
      const start = performance.now()
      sanitize(input)
      expect(performance.now() - start).toBeLessThan(50)
    }
  })
})
