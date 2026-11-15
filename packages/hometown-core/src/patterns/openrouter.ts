// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: OpenRouter API key
// Pattern:  sk-or-[a-zA-Z0-9_-]{20,}
// Provenance: OpenRouter API key format
// FP risk:  low
//
// Runs before openai.legacy_key.
import { PLACEHOLDERS } from '../placeholders.js'
import type { RegexPattern } from './index.js'

export const openrouterApiKeyPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'openrouter.api_key',
  matcher: /sk-or-[a-zA-Z0-9_-]{20,}/g,
  placeholder: PLACEHOLDERS.OPENROUTER_KEY
} as const)
