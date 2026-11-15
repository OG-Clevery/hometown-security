// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: New Relic API key
// Pattern:  NRAK-[A-Z0-9]{27}
// Provenance: New Relic User API key format (NRAK- + 27 uppercase/digits)
// FP risk:  low
import { PLACEHOLDERS } from '../placeholders.js'
import type { RegexPattern } from './index.js'

export const newRelicApiKeyPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'newrelic.api_key',
  matcher: /NRAK-[A-Z0-9]{27}/g,
  placeholder: PLACEHOLDERS.NEW_RELIC_KEY
} as const)
