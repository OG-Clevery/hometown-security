// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: AWS secret access key (assignment form)
// Pattern:  aws_secret_access_key\s*[:=]\s*['"]?([A-Za-z0-9/+=]{40})(?![A-Za-z0-9/+=])  (case-insensitive)
// Provenance: AWS credentials file / AWS_SECRET_ACCESS_KEY environment variable
// FP risk:  low (vendor-specific key name plus exact 40-char length)
//
// Redaction: the 40-char value only; the key name, separator and quotes stay.
// Runs before generic.secret_assignment so this line gets the AWS placeholder.
import { PLACEHOLDERS } from '../placeholders.js'
import type { RegexPattern } from './index.js'

export const awsSecretAssignmentPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'aws.secret_assignment',
  matcher: /(aws_secret_access_key\s*[:=]\s*['"]?)[A-Za-z0-9/+=]{40}(?![A-Za-z0-9/+=])/gi,
  placeholder: PLACEHOLDERS.AWS_SECRET,
  replace: (_match: string, groups: readonly string[]) => `${groups[0] ?? ''}${PLACEHOLDERS.AWS_SECRET}`
} as const)
