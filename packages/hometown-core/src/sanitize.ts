import { PATTERNS, type MatchContext, type Pattern } from './patterns/index.js'

export interface SanitizeOptions {
  /**
   * Enable strict-only patterns (marked `strictOnly` in the registry). Off by
   * default — strict mode trades higher false-positive risk for catching
   * lower-confidence secret shapes.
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
 *   replacement runs on the OUTPUT of the previous pattern. Regex patterns
 *   run through String.prototype.replace (with their optional replacer);
 *   threshold patterns run their pure `apply` over the whole text.
 *
 *   Conflict handling: on overlapping matches between two patterns, the
 *   pattern listed earlier in PATTERNS wins (because it runs first and
 *   replaces the substring with its placeholder before the next pattern
 *   sees it). Therefore: place MORE-SPECIFIC patterns (vendor-prefixed,
 *   high-confidence) BEFORE more-general patterns in the registry.
 *
 *   Idempotency: sanitize(sanitize(x)) === sanitize(x). This is a TESTED
 *   PROPERTY, not a by-construction guarantee: a placeholder inserted by one
 *   pattern can act as a boundary or anchor for another on a second pass.
 *   Patterns avoid this with placeholder-safe lookarounds (see
 *   detection_patterns.md, "Placeholder-safe boundaries"), and
 *   idempotency.test.ts checks every ordered pair of categories.
 *
 * GATING
 *
 *   sanitize() redacts every match unconditionally. Consumers that want
 *   score- or consent-based gating (the extension) apply it before calling.
 *
 * BIAS
 *
 *   When in doubt, do NOT redact. False positives are worse than false
 *   negatives. See CLAUDE.md §9 and docs/specs/non_goals.md.
 */
export function sanitize(text: string, options?: SanitizeOptions): string {
  return applyPatterns(text, PATTERNS, options)
}

/**
 * Registry-independent core of sanitize(), exported for tests only. Not part
 * of the package's public surface (src/index.ts does not re-export it).
 */
export function applyPatterns(
  text: string,
  patterns: readonly Pattern[],
  options?: SanitizeOptions
): string {
  const strict = options?.strict === true
  let result = text
  for (const pattern of patterns) {
    if (pattern.strictOnly === true && !strict) continue
    if (pattern.kind === 'regex') {
      const replacer = pattern.replace
      result =
        replacer === undefined
          ? result.replace(pattern.matcher, pattern.placeholder)
          : result.replace(pattern.matcher, (match: string, ...args: unknown[]) =>
              replacer(match, captureGroups(args), matchContext(args))
            )
    } else {
      result = pattern.apply(result)
    }
  }
  return result
}

// String.prototype.replace calls the replacer with
// (match, ...groups, offset, input[, namedGroups]). Groups are strings or
// undefined, so the first number is always the offset.
function offsetIndex(args: readonly unknown[]): number {
  return args.findIndex((a) => typeof a === 'number')
}

function captureGroups(args: readonly unknown[]): string[] {
  return args.slice(0, offsetIndex(args)).map((g) => (typeof g === 'string' ? g : ''))
}

function matchContext(args: readonly unknown[]): MatchContext {
  const i = offsetIndex(args)
  const offset = args[i]
  const input = args[i + 1]
  return {
    offset: typeof offset === 'number' ? offset : 0,
    input: typeof input === 'string' ? input : ''
  }
}
