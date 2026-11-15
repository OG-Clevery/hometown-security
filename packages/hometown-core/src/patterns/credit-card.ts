// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: Credit card number (Luhn-validated)
// Pattern:  (?<![\w\]])\d{13,19}(?![\w\[])  then the Luhn checksum
// Provenance: ISO/IEC 7812 PAN lengths (13-19) with the Luhn check digit
// FP risk:  low (Luhn removes most accidental digit runs)
//
// Placeholder-safe boundaries instead of \b (spec: Core).
import { PLACEHOLDERS } from '../placeholders.js'
import { luhnValid } from './_luhn.js'
import type { RegexPattern } from './index.js'

export const creditCardPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'pii.credit_card',
  matcher: /(?<![\w\]])\d{13,19}(?![\w\[])/g,
  placeholder: PLACEHOLDERS.CREDIT_CARD,
  replace: (match: string) => (luhnValid(match) ? PLACEHOLDERS.CREDIT_CARD : match)
} as const)
