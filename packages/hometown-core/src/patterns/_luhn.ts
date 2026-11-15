// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Luhn (mod 10) checksum, required before any credit-card redaction (core
// design doc §6.3: "Regex match without Luhn -> no redaction").

/** True when `digits` (ASCII 0-9 only) passes the Luhn checksum. */
export function luhnValid(digits: string): boolean {
  let sum = 0
  let double = false
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48
    if (n < 0 || n > 9) return false
    if (double) {
      n *= 2
      if (n > 9) n -= 9
    }
    sum += n
    double = !double
  }
  return digits.length > 0 && sum % 10 === 0
}
