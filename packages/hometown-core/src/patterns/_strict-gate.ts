// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Strict-mode high-entropy gate (core design doc §6.3). A strict-only
// candidate is redacted only if it passes ALL of:
//   length >= 20, not a UUID, not pure hex, >= 2 character classes,
//   Shannon entropy >= 4.0 bits/char.
// ("Not a clean Base64 string of a known-benign shape" has no catalog of
// benign shapes yet; the benign shapes tested in fp-guards.test.ts fail the
// candidate regexes before reaching this gate.)

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PURE_HEX = /^[0-9a-f]+$/i

export function shannonEntropy(s: string): number {
  if (s.length === 0) return 0
  const counts = new Map<string, number>()
  for (const ch of s) counts.set(ch, (counts.get(ch) ?? 0) + 1)
  let bits = 0
  for (const n of counts.values()) {
    const p = n / s.length
    bits -= p * Math.log2(p)
  }
  return bits
}

function characterClasses(s: string): number {
  return (
    Number(/[a-z]/.test(s)) +
    Number(/[A-Z]/.test(s)) +
    Number(/[0-9]/.test(s)) +
    Number(/[^A-Za-z0-9]/.test(s))
  )
}

export function passesStrictGate(candidate: string): boolean {
  return (
    candidate.length >= 20 &&
    !UUID.test(candidate) &&
    !PURE_HEX.test(candidate) &&
    characterClasses(candidate) >= 2 &&
    shannonEntropy(candidate) >= 4.0
  )
}
