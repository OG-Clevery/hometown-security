// Storage types — see docs/specs/data_models.md

export type SchemaVersion = 1

export type StableSignals = {
  hardwareConcurrency: number
  platform: string
  timezone: string
}

export type ScreenSignals = {
  width: number
  height: number
  colorDepth: number
}

export type SemiStableSignals = {
  webglRenderer: string
  webglVendor: string
  canvasHash: string
  audioContextHash: string
  screen: ScreenSignals
}

export type Fingerprint = {
  stable: StableSignals
  semiStable: SemiStableSignals
}

export type FingerprintRecord = {
  schemaVersion: SchemaVersion
  fingerprint: Fingerprint
  hash: string
  anchoredAt: number
}

export type ConfigRecord = {
  schemaVersion: SchemaVersion
  protectedDomains: string[]
  aiDomains: string[]
  scoreThreshold: number
  enabled: boolean
  trustedDomains: string[]
}

export type ShadowModeRecord = {
  schemaVersion: SchemaVersion
  active: boolean
  expiresAt: number
  nearMissCount: number
}

export type AnomalySeverity = 'stable-mismatch' | 'fuzzy-drift'

export type AnomalyRecord = {
  schemaVersion: SchemaVersion
  detectedAt: number
  fromFingerprintHash: string
  severity: AnomalySeverity
}

export type StorageAdapter = {
  get(key: string): Promise<unknown | undefined>
  set(key: string, value: unknown): Promise<void>
}
