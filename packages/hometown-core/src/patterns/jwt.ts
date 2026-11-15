// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: Generic JWT
// Pattern:  (?<![A-Za-z0-9_\-\]])eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+
// Provenance: JOSE compact serialization (base64url header.payload.signature)
// FP risk:  medium (JWTs are shared in dev contexts)
//
// The leading lookbehind is REQUIRED: without it the regex is quadratic
// on long eyJ runs (~1,170 ms on 50 KB). See the spec's Performance note.
import { PLACEHOLDERS } from '../placeholders.js'
import type { RegexPattern } from './index.js'

export const jwtPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'jwt.generic',
  matcher: /(?<![A-Za-z0-9_\-\]])eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,
  placeholder: PLACEHOLDERS.JWT
} as const)
