// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: PyPI token
// Pattern:  pypi-AgE[A-Za-z0-9_-]{50,}
// Provenance: PyPI API token format (pypi-AgE... macaroon prefix)
// FP risk:  low
import { PLACEHOLDERS } from '../placeholders.js'
import type { RegexPattern } from './index.js'

export const pypiTokenPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'pypi.token',
  matcher: /pypi-AgE[A-Za-z0-9_-]{50,}/g,
  placeholder: PLACEHOLDERS.PYPI_TOKEN
} as const)
