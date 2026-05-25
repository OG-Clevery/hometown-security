// The canonical user-visible redaction strings. These are the only sanctioned
// values; consumers MUST NOT hard-code placeholder strings elsewhere.
//
// Format rule: [REDACTED_<UPPERCASE_CATEGORY>]. No suffixes, no length hints,
// no per-match counts — those would leak entropy about the original secret.
export const PLACEHOLDERS = Object.freeze({
  AWS_KEY: '[REDACTED_AWS_KEY]',
  AWS_SECRET: '[REDACTED_AWS_SECRET]',
  STRIPE_KEY: '[REDACTED_STRIPE_KEY]',
  GITHUB_TOKEN: '[REDACTED_GITHUB_TOKEN]',
  OPENAI_KEY: '[REDACTED_OPENAI_KEY]',
  ANTHROPIC_KEY: '[REDACTED_ANTHROPIC_KEY]',
  OPENROUTER_KEY: '[REDACTED_OPENROUTER_KEY]',
  GOOGLE_API_KEY: '[REDACTED_GOOGLE_API_KEY]',
  SLACK_TOKEN: '[REDACTED_SLACK_TOKEN]',
  SSN: '[REDACTED_SSN]',
  CREDIT_CARD: '[REDACTED_CREDIT_CARD]',
  DB_URI: '[REDACTED_DB_URI]',
  SECRET: '[REDACTED_SECRET]'
} as const)

export type PlaceholderKey = keyof typeof PLACEHOLDERS
