// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: Google API key
// Pattern:  AIza[0-9A-Za-z_-]{35}
// Provenance: Google Cloud API key format (public docs)
// FP risk:  low (AIza + exactly 35 chars is distinctive)
import { PLACEHOLDERS } from '../placeholders.js'
import type { RegexPattern } from './index.js'

export const googleApiKeyPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'google.api_key',
  matcher: /AIza[0-9A-Za-z_-]{35}/g,
  placeholder: PLACEHOLDERS.GOOGLE_API_KEY
} as const)
