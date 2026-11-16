// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: AWS secret access key (heuristic, lower confidence), STRICT ONLY
// Pattern:  candidate (?<![A-Za-z0-9/+=])[A-Za-z0-9/+=]{40}(?![A-Za-z0-9/+=])
//           within 200 chars of the anchor (?<!\[REDACTED_)\b(?:AKIA|aws)  (case-insensitive)
//           AND passing the strict gate (./_strict-gate.ts, design doc §6.3)
// Provenance: AWS secret access key format (40 chars of base64 alphabet)
// FP risk:  high in isolation; hence strict-only plus proximity plus gate
//
// Idempotency: redacting a 40-char candidate inserts a 21-char placeholder,
// which on a second pass would pull other candidates 19 chars closer to an
// anchor. Distances therefore count each [REDACTED_AWS_SECRET] as the 40
// chars it replaced, so both passes measure the same distance.
import { PLACEHOLDERS } from '../placeholders.js'
import { passesStrictGate } from './_strict-gate.js'
import type { MatchContext, RegexPattern } from './index.js'

const WINDOW = 200
const ANCHOR = /(?<!\[REDACTED_)\b(?:AKIA|aws)/gi
const SHRINK = 40 - PLACEHOLDERS.AWS_SECRET.length

function adjustedLength(gap: string): number {
  return gap.length + gap.split(PLACEHOLDERS.AWS_SECRET).length * SHRINK - SHRINK
}

// Adjusted distance >= raw distance, so an anchor that qualifies is always
// within WINDOW raw chars. Scan only that slice (O(window) per candidate,
// not O(input)). The extra MARGIN keeps the anchor's lookbehind
// ("[REDACTED_" is 10 chars) and \b context inside the slice.
const MARGIN = 16

function nearAnchor(match: string, { offset, input }: MatchContext): boolean {
  const end = offset + match.length
  const lo = Math.max(0, offset - WINDOW - MARGIN)
  const region = input.slice(lo, Math.min(input.length, end + WINDOW + MARGIN))
  for (const a of region.matchAll(ANCHOR)) {
    const aStart = lo + a.index
    const aEnd = aStart + a[0].length
    if (aStart <= offset && adjustedLength(input.slice(aStart, offset)) <= WINDOW) return true
    if (aEnd >= end && adjustedLength(input.slice(end, aEnd)) <= WINDOW) return true
  }
  return false
}

export const awsSecretProximityPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'aws.secret_proximity',
  matcher: /(?<![A-Za-z0-9/+=])[A-Za-z0-9/+=]{40}(?![A-Za-z0-9/+=])/g,
  placeholder: PLACEHOLDERS.AWS_SECRET,
  strictOnly: true,
  replace: (match: string, _groups: readonly string[], ctx: MatchContext) =>
    passesStrictGate(match) && nearAnchor(match, ctx) ? PLACEHOLDERS.AWS_SECRET : match
} as const)
