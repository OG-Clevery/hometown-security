// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: GitHub PAT / OAuth token
// Pattern:  gh[pousr]_[a-zA-Z0-9]{36,}
// Provenance: GitHub token prefix scheme (ghp_, gho_, ghu_, ghs_, ghr_)
// FP risk:  low
import { PLACEHOLDERS } from '../placeholders.js'
import type { RegexPattern } from './index.js'

export const githubTokenPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'github.token',
  matcher: /gh[pousr]_[a-zA-Z0-9]{36,}/g,
  placeholder: PLACEHOLDERS.GITHUB_TOKEN
} as const)
