// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: US Social Security Number
// Pattern:  (?<![\w\]])\d{3}-\d{2}-\d{4}(?![\w\[])
// Provenance: SSA SSN display format (AAA-GG-SSSS)
// FP risk:  medium (some phone formats resemble it); boundaries required
//
// Placeholder-safe boundaries instead of \b (spec: Core), so a [REDACTED_*]
// placeholder next to the digits never creates a match on a second pass.
import { PLACEHOLDERS } from '../placeholders.js'
import type { RegexPattern } from './index.js'

export const usSsnPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'pii.us_ssn',
  matcher: /(?<![\w\]])\d{3}-\d{2}-\d{4}(?![\w\[])/g,
  placeholder: PLACEHOLDERS.SSN
} as const)
