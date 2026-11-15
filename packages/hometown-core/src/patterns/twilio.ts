// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: Twilio API key SID
// Pattern:  (?<![\w\]])SK[a-f0-9]{32}(?![\w\[])
// Provenance: Twilio API Key SID format (uppercase SK + 32 lowercase hex)
// FP risk:  low (uppercase SK distinguishes it from lowercase sk- prefixes)
//
// Placeholder-safe boundaries instead of \b (spec: Core), so a
// [REDACTED_*] placeholder next to the SID never creates a match on a second pass.
import { PLACEHOLDERS } from '../placeholders.js'
import type { RegexPattern } from './index.js'

export const twilioApiKeySidPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'twilio.api_key_sid',
  matcher: /(?<![\w\]])SK[a-f0-9]{32}(?![\w\[])/g,
  placeholder: PLACEHOLDERS.TWILIO_KEY
} as const)
