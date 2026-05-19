import type { Migration, Versioned } from './types'

export function runMigrations<T extends Versioned>(
  obj: T | null,
  targetVersion: number,
  migrations: ReadonlyArray<Migration>
): T | null {
  if (obj === null) return null
  if (obj.schemaVersion > targetVersion) return null
  let current: Versioned = obj
  while (current.schemaVersion < targetVersion) {
    const m = migrations.find((x) => x.fromVersion === current.schemaVersion)
    if (!m) {
      throw new Error(
        `No migration registered for v${current.schemaVersion} → v${current.schemaVersion + 1}`
      )
    }
    current = m.migrate(current)
  }
  return current as T
}
