// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: Anthropic API key
// Pattern:  sk-ant-[a-zA-Z0-9_-]{90,}
// Provenance: Anthropic API key format (public docs)
// FP risk:  low (sk-ant- prefix is distinctive; {90,} body excludes prose mentions)
//
// Runs before openai.legacy_key so the generic sk- shape never claims it.
import { PLACEHOLDERS } from '../placeholders.js'
import type { RegexPattern } from './index.js'

export const anthropicApiKeyPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'anthropic.api_key',
  matcher: /sk-ant-[a-zA-Z0-9_-]{90,}/g,
  placeholder: PLACEHOLDERS.ANTHROPIC_KEY
} as const)
