// Migration types — see docs/specs/data_models.md §Migration Strategy

export type Versioned = { schemaVersion: number }

export type Migration = {
  fromVersion: number
  toVersion: number
  migrate: (obj: Versioned) => Versioned
}
