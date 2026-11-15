// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: Slack token
// Pattern:  xox[abprs]-[A-Za-z0-9-]{10,}
// Provenance: Slack token formats (xoxb-, xoxp-, xoxa-, xoxr-, xoxs-)
// FP risk:  low (prefix + length requirement)
import { PLACEHOLDERS } from '../placeholders.js'
import type { RegexPattern } from './index.js'

export const slackTokenPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'slack.token',
  matcher: /xox[abprs]-[A-Za-z0-9-]{10,}/g,
  placeholder: PLACEHOLDERS.SLACK_TOKEN
} as const)
