// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: PEM private key block
// Pattern:  -----BEGIN (?:[A-Z][A-Z0-9]* )*PRIVATE KEY( BLOCK)?-----[\s\S]*?-----END (?:[A-Z][A-Z0-9]* )*PRIVATE KEY( BLOCK)?-----
// Provenance: PEM-encoded SSH/RSA/DSA/EC/PKCS#8/PGP private keys
// FP risk:  very low (requires a matched BEGIN + END pair; prose showing only
//           the BEGIN line stays untouched; certificates are public material)
//
// Runs FIRST in the registry: the whole multi-line body must be replaced
// before line-oriented patterns see fragments of it.
import { PLACEHOLDERS } from '../placeholders.js'
import type { RegexPattern } from './index.js'

export const pemPrivateKeyBlockPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'pem.private_key_block',
  matcher:
    /-----BEGIN (?:[A-Z][A-Z0-9]* )*PRIVATE KEY( BLOCK)?-----[\s\S]*?-----END (?:[A-Z][A-Z0-9]* )*PRIVATE KEY( BLOCK)?-----/g,
  placeholder: PLACEHOLDERS.PRIVATE_KEY
} as const)
