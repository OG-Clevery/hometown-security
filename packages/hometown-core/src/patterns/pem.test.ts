import { describe, it, expect } from 'vitest'
import { pemPrivateKeyBlockPattern } from './pem.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const BODY = 'MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC7\nfakefakefakefakefakefakefakefakefakefakefakefake=='
const block = (type: string) => `-----BEGIN ${type}-----\n${BODY}\n-----END ${type}-----`

describe('pemPrivateKeyBlockPattern', () => {
  it('has the spec name and placeholder', () => {
    expect(pemPrivateKeyBlockPattern.name).toBe('pem.private_key_block')
    expect(pemPrivateKeyBlockPattern.placeholder).toBe(PLACEHOLDERS.PRIVATE_KEY)
  })

  describe('true positives', () => {
    for (const type of ['RSA PRIVATE KEY', 'EC PRIVATE KEY', 'OPENSSH PRIVATE KEY', 'PGP PRIVATE KEY BLOCK']) {
      it(`redacts the whole ${type} block`, () => {
        expect(sanitize(`key:\n${block(type)}\nend`)).toBe(`key:\n${PLACEHOLDERS.PRIVATE_KEY}\nend`)
      })
    }

    // KNOWN SPEC GAP (found 2026-11-15): the spec regex needs a word before
    // "PRIVATE", so plain PKCS#8 "-----BEGIN PRIVATE KEY-----" is NOT matched,
    // in core or in the shipped extension. A regex change needs founder
    // approval (plan §6), so this is recorded rather than silently fixed.
    it.todo('redacts a plain PKCS#8 "BEGIN PRIVATE KEY" block (spec gap, pending approval)')

    it('redacts two blocks independently (non-greedy)', () => {
      const input = `${block('RSA PRIVATE KEY')}\nbetween\n${block('EC PRIVATE KEY')}`
      expect(sanitize(input)).toBe(`${PLACEHOLDERS.PRIVATE_KEY}\nbetween\n${PLACEHOLDERS.PRIVATE_KEY}`)
    })
  })

  describe('false positives (must NOT match)', () => {
    it('leaves a certificate (public material) untouched', () => {
      const cert = block('CERTIFICATE')
      expect(sanitize(cert)).toBe(cert)
    })

    it('leaves a BEGIN line without an END untouched', () => {
      const prose = 'Your key file starts with -----BEGIN RSA PRIVATE KEY----- and then base64.'
      expect(sanitize(prose)).toBe(prose)
    })

    it('leaves a public key untouched', () => {
      const pub = block('PUBLIC KEY')
      expect(sanitize(pub)).toBe(pub)
    })
  })
})
