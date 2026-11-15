// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: AWS access key ID
// Pattern:  AKIA[0-9A-Z]{16}
// Provenance: AWS IAM access key format
// FP risk:  low
//
// The AWS documentation example AKIAIOSFODNN7EXAMPLE IS redacted (spec decision).
import { PLACEHOLDERS } from '../placeholders.js'
import type { RegexPattern } from './index.js'

export const awsAccessKeyIdPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'aws.access_key_id',
  matcher: /AKIA[0-9A-Z]{16}/g,
  placeholder: PLACEHOLDERS.AWS_KEY
} as const)
