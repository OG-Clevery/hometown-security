// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: OpenAI legacy API key
// Pattern:  sk-[a-zA-Z0-9]{48}
// Provenance: OpenAI API key format
// FP risk:  medium (generic sk- shape); safe only because every other sk- vendor
//           pattern is registered earlier and the hyphen/underscore after their
//           prefix breaks the 48-char alphanumeric run
//
// MUST stay after anthropic/openai.project/openrouter/stripe in PATTERNS.
import { PLACEHOLDERS } from '../placeholders.js'
import type { RegexPattern } from './index.js'

export const openaiLegacyKeyPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'openai.legacy_key',
  matcher: /sk-[a-zA-Z0-9]{48}/g,
  placeholder: PLACEHOLDERS.OPENAI_KEY
} as const)
