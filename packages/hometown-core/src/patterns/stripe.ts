// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: Stripe Live secret key
// Pattern:  sk_live_[a-zA-Z0-9]{24,}
// Provenance: Stripe API key format (vendor public docs)
// FP risk:  low (sk_live_ prefix is vendor-specific; the {24,} body length
//           prevents matching prose mentions of "sk_live")
//
// EXPLICIT EXCLUSION enforced by the regex prefix: Stripe TEST keys
// (sk_test_..., pk_test_...) are designed by Stripe to be shareable in docs
// and examples — they are NOT secrets. The sk_live_ prefix in this matcher
// guarantees test keys are never matched. See detection_patterns.md
// "Stripe Test (EXPLICIT EXCLUSION)" section.
import { PLACEHOLDERS } from '../placeholders.js'

import type { RegexPattern } from './index.js'

export const stripeLiveKeyPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'stripe.live_key' as const,
  matcher: /sk_live_[a-zA-Z0-9]{24,}/g,
  placeholder: PLACEHOLDERS.STRIPE_KEY
} as const)
