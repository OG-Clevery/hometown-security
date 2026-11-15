// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: SendGrid API key
// Pattern:  SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}
// Provenance: SendGrid API key format (three-segment dotted form)
// FP risk:  low (exact-length three-part structure)
import { PLACEHOLDERS } from '../placeholders.js'
import type { RegexPattern } from './index.js'

export const sendgridApiKeyPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'sendgrid.api_key',
  matcher: /SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}/g,
  placeholder: PLACEHOLDERS.SENDGRID_KEY
} as const)
