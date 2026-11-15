import { describe, it, expect } from 'vitest'
import { usRoutingPattern } from './routing.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const PH = PLACEHOLDERS.ROUTING_NUMBER

describe('usRoutingPattern', () => {
  it('has the spec name and placeholder', () => {
    expect(usRoutingPattern.name).toBe('pii.us_routing')
    expect(usRoutingPattern.placeholder).toBe(PH)
  })

  it('redacts a 9-digit number near each keyword', () => {
    expect(sanitize('Routing: 021000021')).toBe(`Routing: ${PH}`)
    expect(sanitize('ABA 021000021 acct below')).toBe(`ABA ${PH} acct below`)
    expect(sanitize('wire to 021000021 today')).toBe(`wire to ${PH} today`)
    expect(sanitize('021000021 is the transit number')).toBe(`${PH} is the transit number`)
  })

  it('leaves a 9-digit number with no keyword within 50 chars untouched', () => {
    for (const input of ['order 021000021 shipped', `routing ${'x'.repeat(60)} 021000021`]) {
      expect(sanitize(input), input).toBe(input)
    }
  })

  it('keywords must be whole words', () => {
    const input = 'rewired 021000021'
    expect(sanitize(input)).toBe(input)
  })

  it('leaves 8- and 10-digit runs untouched', () => {
    for (const input of ['routing 02100002', 'routing 0210000210']) {
      expect(sanitize(input), input).toBe(input)
    }
  })
})
