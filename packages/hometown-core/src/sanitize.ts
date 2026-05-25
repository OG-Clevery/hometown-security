import { PATTERNS } from './patterns/index.js'

export interface SanitizeOptions {
  /**
   * Enable high-entropy / strict-only patterns. Off by default — strict mode
   * trades higher false-positive risk for catching unknown-shape secrets.
   * (No strict-only patterns exist in the current scaffold; the option is
   * wired so adding them later is a non-breaking change.)
   */
  readonly strict?: boolean
}

/**
 * Redact secrets in `text` and return the sanitized string. Pure function:
 * no I/O, no mutation, no callbacks. Same input always produces the same
 * output.
 *
 * EXECUTION-ORDER CONTRACT
 *
 *   Sequential application: patterns are applied in registry order (the
 *   order they appear in PATTERNS in src/patterns/index.ts). Each pattern's
 *   replacement runs on the OUTPUT of the previous pattern. This means a
 *   pattern listed later cannot un-redact what an earlier pattern matched —
 *   placeholders are uppercase bracketed and no detection pattern matches
 *   them.
 *
 *   Conflict handling: on overlapping matches between two patterns, the
 *   pattern listed earlier in PATTERNS wins (because it runs first and
 *   replaces the substring with its placeholder before the next pattern
 *   sees it). Therefore: place MORE-SPECIFIC patterns (vendor-prefixed,
 *   high-confidence) BEFORE more-general patterns (high-entropy
 *   catch-alls) in the registry.
 *
 *   Idempotency: sanitize(sanitize(x)) === sanitize(x). Guaranteed by
 *   construction — the placeholder format [REDACTED_*] is designed so no
 *   detection pattern matches it.
 *
 * BIAS
 *
 *   When in doubt, do NOT redact. False positives are worse than false
 *   negatives. See CLAUDE.md §9 and docs/specs/non_goals.md.
 */
export function sanitize(text: string, _options?: SanitizeOptions): string {
  let result = text
  for (const pattern of PATTERNS) {
    result = result.replace(pattern.matcher, pattern.placeholder)
  }
  return result
}
