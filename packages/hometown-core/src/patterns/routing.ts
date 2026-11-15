// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: US routing number (ABA)
// Pattern:  (?<![\w\]])\d{9}(?![\w\[])  with a keyword \b(routing|ABA|wire|transit)\b
//           (case-insensitive) within 50 characters on either side
// Provenance: ABA routing transit number format (9 digits)
// FP risk:  medium without the proximity rule, low with it
//
// Placeholder-safe boundaries instead of \b around the digits (spec: Core).
// The keywords are never redacted, so both passes see the same keywords and
// proximity stays stable.
import { PLACEHOLDERS } from '../placeholders.js'
import type { MatchContext, RegexPattern } from './index.js'

const KEYWORD = /\b(?:routing|ABA|wire|transit)\b/i
const WINDOW = 50

export const usRoutingPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'pii.us_routing',
  matcher: /(?<![\w\]])\d{9}(?![\w\[])/g,
  placeholder: PLACEHOLDERS.ROUTING_NUMBER,
  replace: (match: string, _groups: readonly string[], { offset, input }: MatchContext) => {
    const around = input.slice(Math.max(0, offset - WINDOW), offset + match.length + WINDOW)
    return KEYWORD.test(around) ? PLACEHOLDERS.ROUTING_NUMBER : match
  }
} as const)
