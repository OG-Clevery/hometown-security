import { describe, it, expect } from 'vitest'
import { awsSecretAssignmentPattern } from './aws-secret-assignment.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const PH = PLACEHOLDERS.AWS_SECRET
const SECRET = 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY'

describe('awsSecretAssignmentPattern', () => {
  it('has the spec name and placeholder', () => {
    expect(awsSecretAssignmentPattern.name).toBe('aws.secret_assignment')
    expect(awsSecretAssignmentPattern.placeholder).toBe(PH)
  })

  it('redacts only the value in env, credentials-file and quoted forms', () => {
    expect(sanitize(`AWS_SECRET_ACCESS_KEY=${SECRET}`)).toBe(`AWS_SECRET_ACCESS_KEY=${PH}`)
    expect(sanitize(`aws_secret_access_key = ${SECRET}`)).toBe(`aws_secret_access_key = ${PH}`)
    expect(sanitize(`aws_secret_access_key: "${SECRET}"`)).toBe(`aws_secret_access_key: "${PH}"`)
    expect(sanitize(`export AWS_SECRET_ACCESS_KEY='${SECRET}'\nnext`)).toBe(`export AWS_SECRET_ACCESS_KEY='${PH}'\nnext`)
  })

  it('leaves 39- and 41-char values untouched', () => {
    for (const v of [SECRET.slice(0, 39), SECRET + 'Z']) {
      const input = `AWS_SECRET_ACCESS_KEY=${v}`
      expect(sanitize(input)).toBe(input)
    }
  })

  it('leaves empty and placeholder values untouched', () => {
    for (const input of ['AWS_SECRET_ACCESS_KEY=', 'AWS_SECRET_ACCESS_KEY=<your-secret-key>', 'AWS_SECRET_ACCESS_KEY=${AWS_SECRET}']) {
      expect(sanitize(input)).toBe(input)
    }
  })
})
