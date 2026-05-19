import { describe, it, expect } from 'vitest'
import { runMigrations } from './index'
import type { Migration } from './types'

describe('runMigrations', () => {
  it('returns null for null input', () => {
    expect(runMigrations(null, 1, [])).toBe(null)
  })

  it('returns null for downgrade (regen scenario)', () => {
    const obj = { schemaVersion: 2, value: 'x' }
    expect(runMigrations(obj, 1, [])).toBe(null)
  })

  it('returns object unchanged when already at target', () => {
    const obj = { schemaVersion: 1, value: 'x' }
    expect(runMigrations(obj, 1, [])).toEqual(obj)
  })

  it('runs a single forward migration', () => {
    const v1Tov2: Migration = {
      fromVersion: 1,
      toVersion: 2,
      migrate: (o) => ({ ...o, schemaVersion: 2, extra: 99 })
    }
    const result = runMigrations(
      { schemaVersion: 1, value: 'x' },
      2,
      [v1Tov2]
    )
    expect(result).toEqual({ schemaVersion: 2, value: 'x', extra: 99 })
  })

  it('runs a multi-step forward migration chain', () => {
    const v1Tov2: Migration = {
      fromVersion: 1,
      toVersion: 2,
      migrate: (o) => ({ ...o, schemaVersion: 2 })
    }
    const v2Tov3: Migration = {
      fromVersion: 2,
      toVersion: 3,
      migrate: (o) => ({ ...o, schemaVersion: 3 })
    }
    const result = runMigrations(
      { schemaVersion: 1, value: 'x' },
      3,
      [v1Tov2, v2Tov3]
    )
    expect(result).toEqual({ schemaVersion: 3, value: 'x' })
  })

  it('throws when a required migration is missing', () => {
    const obj = { schemaVersion: 1, value: 'x' }
    expect(() => runMigrations(obj, 2, [])).toThrow(/No migration registered/)
  })

  it('does not mutate the input object', () => {
    const v1Tov2: Migration = {
      fromVersion: 1,
      toVersion: 2,
      migrate: (o) => ({ ...o, schemaVersion: 2, added: true })
    }
    const obj = { schemaVersion: 1, value: 'x' } as const
    runMigrations(obj, 2, [v1Tov2])
    expect(obj).toEqual({ schemaVersion: 1, value: 'x' })
  })
})
