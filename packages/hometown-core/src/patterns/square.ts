// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: Square OAuth credential
// Pattern:  sq0(?:atp|csp)-[A-Za-z0-9_-]{22,43}
// Provenance: Square OAuth credentials: sq0atp- (access token), sq0csp- (client secret)
// FP risk:  low (uncommon prefix)
import { PLACEHOLDERS } from '../placeholders.js'
import type { RegexPattern } from './index.js'

export const squareOauthPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'square.oauth',
  matcher: /sq0(?:atp|csp)-[A-Za-z0-9_-]{22,43}/g,
  placeholder: PLACEHOLDERS.SQUARE_TOKEN
} as const)
