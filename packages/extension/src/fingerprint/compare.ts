import type { Fingerprint } from '../storage/types'
import { stringSimilarity, structuralSimilarity } from './similarity'

export type ComparisonReason =
  | 'first-run'
  | 'match'
  | 'fuzzy-drift'
  | 'stable-mismatch'

export type ComparisonResult = {
  isMatch: boolean
  similarity: number
  reason: ComparisonReason
}

export const DEFAULT_THRESHOLD = 0.8

export function compareFingerprints(
  stored: Fingerprint | null,
  current: Fingerprint,
  threshold: number = DEFAULT_THRESHOLD
): ComparisonResult {
  if (stored === null) {
    return { isMatch: false, similarity: 0, reason: 'first-run' }
  }

  const s = stored.stable
  const c = current.stable
  if (
    s.hardwareConcurrency !== c.hardwareConcurrency ||
    s.platform !== c.platform ||
    s.timezone !== c.timezone
  ) {
    return { isMatch: false, similarity: 0, reason: 'stable-mismatch' }
  }

  const ss = stored.semiStable
  const cs = current.semiStable

  const canvasSim = stringSimilarity(ss.canvasHash, cs.canvasHash)
  const audioSim = stringSimilarity(ss.audioContextHash, cs.audioContextHash)
  const webglSim =
    (stringSimilarity(ss.webglRenderer, cs.webglRenderer) +
      stringSimilarity(ss.webglVendor, cs.webglVendor)) /
    2
  const screenSim = structuralSimilarity(ss.screen, cs.screen)

  const similarity = (canvasSim + audioSim + webglSim + screenSim) / 4

  if (similarity >= threshold) {
    return { isMatch: true, similarity, reason: 'match' }
  }
  return { isMatch: false, similarity, reason: 'fuzzy-drift' }
}
