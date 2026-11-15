// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: npm token
// Pattern:  npm_[A-Za-z0-9]{36}
// Provenance: npm access token format (npm docs)
// FP risk:  low
import { PLACEHOLDERS } from '../placeholders.js'
import type { RegexPattern } from './index.js'

export const npmTokenPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'npm.token',
  matcher: /npm_[A-Za-z0-9]{36}/g,
  placeholder: PLACEHOLDERS.NPM_TOKEN
} as const)
