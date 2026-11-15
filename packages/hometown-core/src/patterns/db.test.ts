import { describe, it, expect } from 'vitest'
import { dbConnectionStringPattern } from './db.js'
import { PLACEHOLDERS } from '../placeholders.js'
import { sanitize } from '../sanitize.js'

const P = PLACEHOLDERS.DB_URI

describe('dbConnectionStringPattern', () => {
  it('has the spec name and placeholder', () => {
    expect(dbConnectionStringPattern.name).toBe('db.connection_string')
    expect(dbConnectionStringPattern.placeholder).toBe(P)
  })

  describe('true positives (whole URL redacted)', () => {
    const cases = [
      'postgres://app:Xk9mPq2Lr@db.internal:5432/prod',
      'postgresql://app:Xk9mPq2Lr@db.internal/prod?sslmode=require',
      'mongodb+srv://svc:Hn4vB8qZ1@cluster0.example.net/orders',
      'mongodb://svc:Hn4vB8qZ1@10.0.0.4:27017',
      'mysql://root:Tr0ub4dor3@localhost:3306/app',
      'redis://default:Qw3rTy9Zx@cache:6379',
      'rediss://default:Qw3rTy9Zx@cache.example.com:6380/0'
    ]
    for (const url of cases) {
      it(url.split(':')[0] + ' URL', () => {
        expect(sanitize(`DATABASE_URL=${url}`)).toBe(`DATABASE_URL=${P}`)
      })
    }

    it('redacts a URL in prose and keeps the surrounding text', () => {
      expect(sanitize('connect with postgres://app:Xk9mPq2Lr@db/prod then run')).toBe(`connect with ${P} then run`)
    })
  })

  describe('false positives (must NOT match)', () => {
    const negatives = [
      'postgres://user:pass@host:5432/db',
      'postgres://user:password@host:5432/db',
      'mongodb+srv://admin:<password>@cluster.mongodb.net',
      'postgres://app:${DB_PASSWORD}@db/prod',
      'postgres://app:{password}@db/prod',
      'postgres://app:xxxx@db/prod',
      'postgres://app:....@db/prod',
      'postgres://app:your_password@db/prod',
      'postgres://app:abc12@db/prod',
      'postgres://host:5432/db',
      'https://user:Xk9mPq2Lr@example.com/'
    ]
    for (const url of negatives) {
      it(url, () => {
        expect(sanitize(url)).toBe(url)
      })
    }
  })
})
