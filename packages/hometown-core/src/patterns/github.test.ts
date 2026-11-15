import { describe, it, expect } from 'vitest'
import { githubTokenPattern } from './github.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const PH = PLACEHOLDERS.GITHUB_TOKEN
const POSITIVES: readonly string[] = [
    'ghp_' + 'a'.repeat(36),
    'gho_' + 'b'.repeat(36),
    'ghu_' + 'c'.repeat(40),
    'ghs_' + 'd'.repeat(36),
    'ghr_' + 'e'.repeat(36)
]
const NEGATIVES: readonly string[] = [
    'ghp_short',
    'ghx_' + 'a'.repeat(36)
]

describe('githubTokenPattern', () => {
  it('has the spec name and placeholder', () => {
    expect(githubTokenPattern.name).toBe('github.token')
    expect(githubTokenPattern.placeholder).toBe(PH)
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
