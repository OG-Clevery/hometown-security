// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: Generic secret assignment (low-confidence catch-all)
// Pattern:  ((?:api[_-]?key|secret|token|password)\s*[:=]\s*['"]?)([a-zA-Z0-9_-]{20,})(['"]?)  (case-insensitive)
// Provenance: common key=value / key: value configuration and code forms
// FP risk:  medium (covers obvious assignments only)
//
// Redaction: the ENTIRE value run; the key, separator and quotes stay. No
// upper bound on the value (a {20,256} bound leaked the tail of longer
// secrets; spec 2026-11-15 hotfix). The keyword prefix anchors the match, so
// the unbounded run stays linear.
// Runs after every vendor pattern: a vendor key in api_key=... is already a
// [REDACTED_*] placeholder, which the value class cannot match.
import { PLACEHOLDERS } from '../placeholders.js'
import type { RegexPattern } from './index.js'

export const genericSecretAssignmentPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'generic.secret_assignment',
  matcher: /((?:api[_-]?key|secret|token|password)\s*[:=]\s*['"]?)[a-zA-Z0-9_-]{20,}(['"]?)/gi,
  placeholder: PLACEHOLDERS.SECRET,
  replace: (_match: string, groups: readonly string[]) =>
    `${groups[0] ?? ''}${PLACEHOLDERS.SECRET}${groups[1] ?? ''}`
} as const)
