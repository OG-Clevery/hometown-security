import { describe, it, expect } from 'vitest'
import { slackTokenPattern } from './slack.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const PH = PLACEHOLDERS.SLACK_TOKEN
const POSITIVES: readonly string[] = [
    'xoxb-' + '1234567890-abcdefghij',
    'xoxp-' + 'a'.repeat(20),
    'xoxa-' + 'b'.repeat(12)
]
const NEGATIVES: readonly string[] = [
    'xoxb-',
    'xoxb-short',
    'xoxz-' + 'a'.repeat(20)
]

describe('slackTokenPattern', () => {
  it('has the spec name and placeholder', () => {
    expect(slackTokenPattern.name).toBe('slack.token')
    expect(slackTokenPattern.placeholder).toBe(PH)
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
