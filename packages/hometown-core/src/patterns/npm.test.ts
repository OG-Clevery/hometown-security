import { describe, it, expect } from 'vitest'
import { npmTokenPattern } from './npm.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const PH = PLACEHOLDERS.NPM_TOKEN
const POSITIVES: readonly string[] = [
    'npm_' + 'a'.repeat(36)
]
const NEGATIVES: readonly string[] = [
    'npm_xyz',
    'npm_' + 'a'.repeat(35)
]

describe('npmTokenPattern', () => {
  it('has the spec name and placeholder', () => {
    expect(npmTokenPattern.name).toBe('npm.token')
    expect(npmTokenPattern.placeholder).toBe(PH)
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
