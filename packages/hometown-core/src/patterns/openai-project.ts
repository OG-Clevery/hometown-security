// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: OpenAI project key
// Pattern:  sk-proj-[a-zA-Z0-9_-]{20,}
// Provenance: OpenAI project-scoped API key format
// FP risk:  low
//
// Runs before openai.legacy_key.
import { PLACEHOLDERS } from '../placeholders.js'
import type { RegexPattern } from './index.js'

export const openaiProjectKeyPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'openai.project_key',
  matcher: /sk-proj-[a-zA-Z0-9_-]{20,}/g,
  placeholder: PLACEHOLDERS.OPENAI_KEY
} as const)
