import { describe, it, expect } from 'vitest'
import { pypiTokenPattern } from './pypi.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const PH = PLACEHOLDERS.PYPI_TOKEN
const POSITIVES: readonly string[] = [
    'pypi-AgEIcHlwaS5vcmc' + 'a'.repeat(50)
]
const NEGATIVES: readonly string[] = [
    'pypi-AgE' + 'a'.repeat(10),
    'pypi-token'
]

describe('pypiTokenPattern', () => {
  it('has the spec name and placeholder', () => {
    expect(pypiTokenPattern.name).toBe('pypi.token')
    expect(pypiTokenPattern.placeholder).toBe(PH)
  })

  it('redacts every positive, standalone and embedded in prose', () => {
    for (const p of POSITIVES) {
      expect(sanitize(p), p).toBe(PH)
      expect(sanitize(`use ${p} here`), p).toBe(`use ${PH} here`)
    }
  })

  it('redacts two occurrences in one input', () => {
    const p = POSITIVES[0] ?? ''
    expect(sanitize(`${p}\n${p}`)).toBe(`${PH}\n${PH}`)
  })

  it('leaves every negative untouched', () => {
    for (const n of NEGATIVES) {
      expect(sanitize(n), n).toBe(n)
    }
  })
})
