// Per-field similarity primitives for fingerprint comparison.
// Pure, deterministic, no browser globals — fully testable headless.

export function stringSimilarity(a: string, b: string): number {
  if (a === b) return 1
  const maxLen = Math.max(a.length, b.length)
  if (maxLen === 0) return 1
  const minLen = Math.min(a.length, b.length)
  let matches = 0
  for (let i = 0; i < minLen; i++) {
    if (a[i] === b[i]) matches++
  }
  return matches / maxLen
}

export function structuralSimilarity<T extends Record<string, unknown>>(
  a: T,
  b: T
): number {
  const keys = Object.keys(a) as Array<keyof T>
  if (keys.length === 0) return 1
  let matches = 0
  for (const k of keys) {
    if (a[k] === b[k]) matches++
  }
  return matches / keys.length
}
