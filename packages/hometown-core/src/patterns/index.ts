// Central registry of all detection patterns. sanitize() iterates this list
// in order; see sanitize.ts for the execution-order contract.
//
// Adding a new pattern: implement it in its own file with the source-of-truth
// header (see ./stripe.ts), then add it to PATTERNS below. Place
// more-specific patterns before more-general ones — order determines who
// wins on overlapping matches.
//
// REGEX-STATE RULE (enforced by package-invariants.test.ts): a module-level
// regex carrying the /g or /y flag must never be used with .test() or
// .exec(), whose results depend on the regex's mutable lastIndex.
// String.prototype.replace / match / matchAll reset lastIndex and are safe.
import { anthropicApiKeyPattern } from './anthropic.js'
import { awsAccessKeyIdPattern } from './aws-access-key.js'
import { awsSecretAssignmentPattern } from './aws-secret-assignment.js'
import { awsSecretProximityPattern } from './aws-secret-proximity.js'
import { bulkEmailPattern } from './bulk-email.js'
import { creditCardPattern } from './credit-card.js'
import { dbConnectionStringPattern } from './db.js'
import { genericSecretAssignmentPattern } from './generic-secret.js'
import { githubTokenPattern } from './github.js'
import { googleApiKeyPattern } from './google.js'
import { jwtPattern } from './jwt.js'
import { newRelicApiKeyPattern } from './newrelic.js'
import { npmTokenPattern } from './npm.js'
import { openaiLegacyKeyPattern } from './openai-legacy.js'
import { openaiProjectKeyPattern } from './openai-project.js'
import { openrouterApiKeyPattern } from './openrouter.js'
import { pemPrivateKeyBlockPattern } from './pem.js'
import { pypiTokenPattern } from './pypi.js'
import { usRoutingPattern } from './routing.js'
import { sendgridApiKeyPattern } from './sendgrid.js'
import { slackTokenPattern } from './slack.js'
import { squareOauthPattern } from './square.js'
import { usSsnPattern } from './ssn.js'
import { stripeLiveKeyPattern } from './stripe.js'
import { twilioApiKeySidPattern } from './twilio.js'

/** A regex pattern, applied with String.prototype.replace. */
export interface RegexPattern {
  readonly kind: 'regex'
  readonly name: string
  /** Must carry the /g flag. */
  readonly matcher: RegExp
  readonly placeholder: string
  /** Only applied when sanitize() is called with { strict: true }. */
  readonly strictOnly?: boolean
  /**
   * Optional replacer used in place of the placeholder. Return `match`
   * unchanged to decline a candidate. Must be pure. `groups` holds the
   * capture groups (unmatched optional groups as ''). `context` gives the
   * match offset and the whole input, for proximity rules.
   */
  readonly replace?: (match: string, groups: readonly string[], context: MatchContext) => string
}

/** Where a regex match sits in the text being sanitized. */
export interface MatchContext {
  readonly offset: number
  readonly input: string
}

/**
 * A whole-input pattern, for rules that depend on the input as a whole
 * (e.g. "5+ emails"). Use only when a RegexPattern with a replacer cannot
 * express the rule.
 */
export interface ThresholdPattern {
  readonly kind: 'threshold'
  readonly name: string
  readonly placeholder: string
  readonly strictOnly?: boolean
  /** Pure and total: (input) => output. */
  readonly apply: (text: string) => string
}

export type Pattern = RegexPattern | ThresholdPattern

export const PATTERNS: readonly Pattern[] = Object.freeze([
  pemPrivateKeyBlockPattern,
  dbConnectionStringPattern,
  anthropicApiKeyPattern,
  openaiProjectKeyPattern,
  openrouterApiKeyPattern,
  stripeLiveKeyPattern,
  openaiLegacyKeyPattern,
  awsAccessKeyIdPattern,
  githubTokenPattern,
  jwtPattern,
  googleApiKeyPattern,
  slackTokenPattern,
  npmTokenPattern,
  pypiTokenPattern,
  sendgridApiKeyPattern,
  twilioApiKeySidPattern,
  squareOauthPattern,
  newRelicApiKeyPattern,
  awsSecretAssignmentPattern,
  genericSecretAssignmentPattern,
  awsSecretProximityPattern,
  usSsnPattern,
  creditCardPattern,
  usRoutingPattern,
  bulkEmailPattern
])
