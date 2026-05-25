// Central registry of all detection patterns. sanitize() iterates this list
// in order; see sanitize.ts for the execution-order contract.
//
// Adding a new pattern: implement it in its own file with the source-of-truth
// header (see ./stripe.ts), then add it to PATTERNS below. Place
// more-specific patterns before more-general ones — order determines who
// wins on overlapping matches.
import { stripeLiveKeyPattern } from './stripe.js'

export interface Pattern {
  readonly name: string
  readonly matcher: RegExp
  readonly placeholder: string
}

export const PATTERNS: readonly Pattern[] = Object.freeze([
  stripeLiveKeyPattern
])
