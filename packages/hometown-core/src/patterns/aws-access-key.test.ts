import { describe, it, expect } from 'vitest'
import { awsAccessKeyIdPattern } from './aws-access-key.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const PH = PLACEHOLDERS.AWS_KEY
const POSITIVES: readonly string[] = [
    'AKIAIOSFODNN7EXAMPLE',
    'AKIA' + 'Z9'.repeat(8)
]
const NEGATIVES: readonly string[] = [
    'AKIA123',
    'akia' + 'z9'.repeat(8)
]

describe('awsAccessKeyIdPattern', () => {
  it('has the spec name and placeholder', () => {
    expect(awsAccessKeyIdPattern.name).toBe('aws.access_key_id')
    expect(awsAccessKeyIdPattern.placeholder).toBe(PH)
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
