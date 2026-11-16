// Sanitization engine — pure, idempotent, structure-preserving.
// Replaces high-confidence sensitive tokens with canonical redaction markers.
// Spec: docs/specs/heuristics.md §Sanitization Engine,
// docs/specs/testing_sanitization.md (S1–S10).

import { luhnValid } from './luhn'
import { AWS_SECRET_ASSIGNMENT, DB_PASSWORD_PLACEHOLDER } from './patterns'

export const TOKEN_API_KEY = '[REDACTED_API_KEY]'
export const TOKEN_EMAIL_LIST = '[REDACTED_EMAIL_LIST]'
export const TOKEN_FINANCIAL = '[REDACTED_FINANCIAL_DATA]'

const API_KEY_PATTERNS: ReadonlyArray<RegExp> = [
  // Specific vendor prefixes — apply before generic OpenAI legacy
  /sk-ant-[a-zA-Z0-9_-]{90,}/g,
  /sk-proj-[a-zA-Z0-9_-]{20,}/g,
  /sk-or-[a-zA-Z0-9_-]{20,}/g,
  /sk_live_[a-zA-Z0-9]{24,}/g,
  // Generic OpenAI legacy (hyphen + alphanumeric run; won't match other sk_/sk- prefixes)
  /sk-[a-zA-Z0-9]{48}/g,
  // Distinctive prefixes
  /AKIA[0-9A-Z]{16}/g,
  /gh[pousr]_[a-zA-Z0-9]{36,}/g,
  /(?<![A-Za-z0-9_-])eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,
  // Phase A vendor expansions
  /AIza[0-9A-Za-z_-]{35}/g,
  /xox[abprs]-[A-Za-z0-9-]{10,}/g,
  /npm_[A-Za-z0-9]{36}/g,
  /pypi-AgE[A-Za-z0-9_-]{50,}/g,
  /SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}/g,
  /\bSK[a-f0-9]{32}\b/g,
  /sq0(?:atp|csp)-[A-Za-z0-9_-]{22,43}/g,
  /NRAK-[A-Z0-9]{27}/g
]

// PEM private-key block — match BEGIN through matching END, redact the
// entire multi-line body. Non-greedy so multiple blocks in one paste each
// redact independently.
const PRIVATE_KEY_BLOCK =
  /-----BEGIN (?:[A-Z][A-Z0-9]* )*PRIVATE KEY( BLOCK)?-----[\s\S]*?-----END (?:[A-Z][A-Z0-9]* )*PRIVATE KEY( BLOCK)?-----/g

// DB connection string with embedded user:pass@host — redact the entire
// URL when the password segment is plausibly a real secret. Mirrors the
// detection logic in patterns.ts so we never sanitize a `.env.example`
// placeholder (which would mangle a perfectly safe paste). After @ we
// consume non-whitespace so the whole `host:port/database` path is
// included in the redaction span.
const DB_CONNECTION_STRING =
  /(?:postgres(?:ql)?|mongodb(?:\+srv)?|mysql|rediss?):\/\/[^:@/\s]+:([^@/\s]+)@\S+/g

export function sanitize(text: string): string {
  let result = text

  // Redact PEM blocks first so the multi-line body doesn't survive into
  // subsequent passes (which would only see the BEGIN line otherwise).
  result = result.replace(PRIVATE_KEY_BLOCK, TOKEN_API_KEY)

  // DB connection strings before generic patterns so the whole URL is
  // redacted instead of just the embedded password segment. Filter out
  // placeholders (same rule as patterns.ts) so example configs survive
  // sanitization intact.
  result = result.replace(DB_CONNECTION_STRING, (match, password: string) => {
    if (password.length < 6 || DB_PASSWORD_PLACEHOLDER.test(password)) return match
    return TOKEN_API_KEY
  })

  for (const re of API_KEY_PATTERNS) {
    result = result.replace(re, TOKEN_API_KEY)
  }

  // AWS secret access key assignment — redact only the 40-char value.
  result = result.replace(AWS_SECRET_ASSIGNMENT, `$1${TOKEN_API_KEY}`)

  // Generic secret assignment — redact the ENTIRE value run, preserve the
  // surrounding `prefix=` and any quotes. No upper bound: a bound such as
  // {20,256} leaves the tail of longer secrets visible. The keyword prefix
  // anchors the match, so an unbounded greedy run stays linear.
  result = result.replace(
    /((?:api[_-]?key|secret|token|password)\s*[:=]\s*['"]?)([a-zA-Z0-9_-]{20,})(['"]?)/gi,
    `$1${TOKEN_API_KEY}$3`
  )

  // US SSN
  result = result.replace(/\b\d{3}-\d{2}-\d{4}\b/g, TOKEN_FINANCIAL)

  // Credit card (Luhn-validated)
  result = result.replace(/\b\d{13,19}\b/g, (m) =>
    luhnValid(m) ? TOKEN_FINANCIAL : m
  )

  // US routing (proximity-gated)
  result = sanitizeUsRouting(result)

  // Bulk emails (consolidate runs when ≥5 emails total)
  result = sanitizeBulkEmails(result)

  return result
}

function sanitizeUsRouting(text: string): string {
  if (!/\b(routing|ABA|wire|transit)\b/i.test(text)) return text
  let out = ''
  let lastIndex = 0
  for (const m of text.matchAll(/\b\d{9}\b/g)) {
    if (m.index === undefined) continue
    const start = Math.max(0, m.index - 50)
    const end = m.index + m[0].length + 50
    const nearKeyword = /\b(routing|ABA|wire|transit)\b/i.test(
      text.slice(start, end)
    )
    out += text.slice(lastIndex, m.index)
    out += nearKeyword ? TOKEN_FINANCIAL : m[0]
    lastIndex = m.index + m[0].length
  }
  out += text.slice(lastIndex)
  return out
}

function sanitizeBulkEmails(text: string): string {
  if (!text.includes('@')) return text
  const EMAIL = /(?<![a-zA-Z0-9._%+-])(?<!:\/\/[^\s/@]{0,64}:)[a-zA-Z0-9._%+-]{1,64}@[a-zA-Z0-9.-]{1,253}\.[a-z]{2,63}/g
  const matches = text.match(EMAIL)
  if (!matches || matches.length < 5) return text
  // First pass: collapse comma/semicolon-separated runs into one token
  const LIST =
    /(?<![a-zA-Z0-9._%+-])(?<!:\/\/[^\s/@]{0,64}:)[a-zA-Z0-9._%+-]{1,64}@[a-zA-Z0-9.-]{1,253}\.[a-z]{2,63}(\s*[,;]\s*(?<![a-zA-Z0-9._%+-])(?<!:\/\/[^\s/@]{0,64}:)[a-zA-Z0-9._%+-]{1,64}@[a-zA-Z0-9.-]{1,253}\.[a-z]{2,63})+/g
  let result = text.replace(LIST, TOKEN_EMAIL_LIST)
  // Second pass: any remaining standalone emails (≥5 trigger threshold met)
  result = result.replace(EMAIL, TOKEN_EMAIL_LIST)
  return result
}
