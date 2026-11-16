// Canonical detection patterns — source of truth is docs/specs/detection_patterns.md.
// Each pattern has a numeric priority; lower runs first. Priority documents
// evaluation order so future, more-generic patterns don't shadow specific
// vendor prefixes. Scoring itself is additive — priority does not affect
// the final score, only iteration order and audit-readability.

import { luhnValid } from './luhn'

export type Pattern = {
  id: string
  priority: number
  weight: number
  scan: (text: string) => number
}

function countMatches(text: string, regex: RegExp): number {
  return text.match(regex)?.length ?? 0
}

// Common placeholder strings used in .env.example / docs / config templates
// where the password field exists structurally but is not a real secret.
// Same set as hometown-core's db pattern (spec: "Database connection string"),
// so detection and redaction agree on what counts as a real DB URL.
const DB_PASSWORD_PLACEHOLDER =
  /^(pass(?:word)?|secret|user(?:name)?|admin|your[-_]?password|<[^>]*>|\$\{[^}]*\}|\{[^}]*\}|x{3,}|\.{3,})$/i

// Same regex as hometown-core's aws.secret_assignment. Group 2 is the
// 40-char value; the trailing lookahead rejects 41+ char runs.
const AWS_SECRET_ASSIGNMENT =
  /(aws_secret_access_key\s*[:=]\s*['"]?)([A-Za-z0-9/+=]{40})(?![A-Za-z0-9/+=])/gi

function isCsvLike(text: string): boolean {
  const lines = text.split('\n').filter((l) => l.trim())
  if (lines.length < 5) return false
  const counts = lines.map((l) => (l.match(/,/g)?.length ?? 0))
  if (counts[0] < 2) return false
  let consecutive = 1
  let maxConsecutive = 1
  for (let i = 1; i < counts.length; i++) {
    if (counts[i] === counts[i - 1] && counts[i] >= 2) {
      consecutive++
      maxConsecutive = Math.max(maxConsecutive, consecutive)
    } else {
      consecutive = 1
    }
  }
  return maxConsecutive >= 5
}

export const PATTERNS: ReadonlyArray<Pattern> = [
  // Priority 10 — specific vendor prefixes (run before generic sk-)
  {
    id: 'anthropic-api-key',
    priority: 10,
    weight: 5,
    scan: (t) => countMatches(t, /sk-ant-[a-zA-Z0-9_-]{90,}/g)
  },
  {
    id: 'openai-project-key',
    priority: 10,
    weight: 5,
    scan: (t) => countMatches(t, /sk-proj-[a-zA-Z0-9_-]{20,}/g)
  },
  {
    id: 'openrouter-api-key',
    priority: 10,
    weight: 5,
    scan: (t) => countMatches(t, /sk-or-[a-zA-Z0-9_-]{20,}/g)
  },
  {
    id: 'stripe-live-key',
    priority: 10,
    weight: 5,
    scan: (t) => countMatches(t, /sk_live_[a-zA-Z0-9]{24,}/g)
  },
  // Priority 10 — Phase A vendor expansions (all high-confidence prefix-anchored)
  {
    id: 'google-api-key',
    priority: 10,
    weight: 5,
    scan: (t) => countMatches(t, /AIza[0-9A-Za-z_-]{35}/g)
  },
  {
    id: 'slack-token',
    priority: 10,
    weight: 5,
    scan: (t) => countMatches(t, /xox[abprs]-[A-Za-z0-9-]{10,}/g)
  },
  {
    id: 'npm-token',
    priority: 10,
    weight: 5,
    scan: (t) => countMatches(t, /npm_[A-Za-z0-9]{36}/g)
  },
  {
    id: 'pypi-token',
    priority: 10,
    weight: 5,
    scan: (t) => countMatches(t, /pypi-AgE[A-Za-z0-9_-]{50,}/g)
  },
  {
    id: 'sendgrid-api-key',
    priority: 10,
    weight: 5,
    scan: (t) => countMatches(t, /SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}/g)
  },
  // Twilio API Key SID — uppercase SK + 32 hex; bounded so it can't collide
  // with the lowercase `sk-` Anthropic/OpenAI prefixes.
  {
    id: 'twilio-api-key',
    priority: 10,
    weight: 5,
    scan: (t) => countMatches(t, /(?<![\w\]])SK[a-f0-9]{32}(?![\w\[])/g)
  },
  // Square OAuth: sq0atp- (access token, 22-char body) or sq0csp- (client
  // secret, 43-char body). Both are real production credentials.
  {
    id: 'square-oauth',
    priority: 10,
    weight: 5,
    scan: (t) => countMatches(t, /sq0(?:atp|csp)-[A-Za-z0-9_-]{22,43}/g)
  },
  {
    id: 'new-relic-api-key',
    priority: 10,
    weight: 5,
    scan: (t) => countMatches(t, /NRAK-[A-Z0-9]{27}/g)
  },
  // PEM private-key block (OPENSSH/RSA/DSA/EC/PKCS8/PGP). Require BOTH
  // the BEGIN and END markers — a real key always has both, while
  // documentation that references the format usually shows only the
  // BEGIN line. This keeps reference prose silent. Same regex as
  // hometown-core's pem.private_key_block.
  {
    id: 'private-key-block',
    priority: 10,
    weight: 5,
    scan: (t) =>
      countMatches(
        t,
        /-----BEGIN (?:[A-Z][A-Z0-9]* )*PRIVATE KEY( BLOCK)?-----[\s\S]*?-----END (?:[A-Z][A-Z0-9]* )*PRIVATE KEY( BLOCK)?-----/g
      )
  },
  // AWS secret access key in its canonical assignment form
  // (AWS_SECRET_ACCESS_KEY=<40>). High confidence: vendor-specific key name
  // plus exact length. The proximity heuristic below stays low-weight for
  // bare 40-char runs. Added in the 2026-11-15 hotfix.
  {
    id: 'aws-secret-assignment',
    priority: 10,
    weight: 5,
    scan: (t) => countMatches(t, AWS_SECRET_ASSIGNMENT)
  },
  // DB connection string with credentials embedded. Match only when
  // `user:pass@host` is present AND the password segment is plausibly
  // a real secret — not a documentation placeholder like `pass`,
  // `<password>`, `${DB_PASSWORD}`, etc. The FP corpus surfaced this:
  // `.env.example` files almost always use `:pass@` as a placeholder,
  // and matching those would prompt the modal on every dev paste of an
  // example config. Real DB passwords are essentially always ≥6 chars
  // and don't match the placeholder forms below.
  {
    id: 'db-connection-string',
    priority: 10,
    weight: 5,
    scan: (t) => {
      // After @ consume the rest of the URL up to whitespace so we
      // match the whole `host:port/database` span (not just `host:port`).
      const re =
        /(?:postgres(?:ql)?|mongodb(?:\+srv)?|mysql|rediss?):\/\/[^:@/\s]+:([^@/\s]+)@\S+/g
      let count = 0
      for (const m of t.matchAll(re)) {
        const pw = m[1]
        if (pw && pw.length >= 6 && !DB_PASSWORD_PLACEHOLDER.test(pw)) count++
      }
      return count
    }
  },

  // Priority 20 — generic OpenAI legacy. Hyphen in `sk-` regex prevents
  // collision with sk_live_/sk_test_; alphanumeric continuation prevents
  // collision with sk-ant-/sk-proj-/sk-or- (each contains a hyphen
  // at position ≤ 7 that breaks the {48} alphanumeric run).
  {
    id: 'openai-legacy-key',
    priority: 20,
    weight: 5,
    scan: (t) => countMatches(t, /sk-[a-zA-Z0-9]{48}/g)
  },

  // Priority 30 — distinctive prefixes
  {
    id: 'aws-access-key',
    priority: 30,
    weight: 5,
    scan: (t) => countMatches(t, /AKIA[0-9A-Z]{16}/g)
  },
  {
    id: 'github-token',
    priority: 30,
    weight: 5,
    scan: (t) => countMatches(t, /gh[pousr]_[a-zA-Z0-9]{36,}/g)
  },

  // Priority 40 — patterns with higher FP risk (lower weight, proximity rules)
  {
    id: 'jwt',
    priority: 40,
    weight: 3,
    scan: (t) =>
      countMatches(t, /(?<![A-Za-z0-9_\-\]])eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g)
  },
  {
    id: 'aws-secret',
    priority: 40,
    weight: 3,
    scan: (t) => {
      // Fast bail-out: no AKIA/aws context anywhere ⇒ no proximity hit possible.
      if (!/AKIA|aws/i.test(t)) return 0
      // Counts ONCE per paste (2026-11-15 hotfix). Scoring multiplies count
      // by weight, so two benign 40-char runs near "aws" (base64, sha256
      // digests, long paths) used to score 3+3 = 6 and open the modal with
      // no secret present. Real AWS creds still score via aws-access-key
      // and aws-secret-assignment (weight 5 each).
      for (const m of t.matchAll(/[a-zA-Z0-9/+=]{40}/g)) {
        if (m.index === undefined) continue
        const start = Math.max(0, m.index - 200)
        const end = m.index + m[0].length + 200
        if (/AKIA|aws/i.test(t.slice(start, end))) return 1
      }
      return 0
    }
  },

  // Priority 50 — generic + PII / financial
  {
    id: 'generic-secret-assignment',
    priority: 50,
    weight: 2,
    scan: (t) =>
      countMatches(
        t,
        /(api[_-]?key|secret|token|password)\s*[:=]\s*['"]?[a-zA-Z0-9_-]{20,}['"]?/gi
      )
  },
  {
    id: 'us-ssn',
    priority: 50,
    weight: 5,
    scan: (t) => countMatches(t, /(?<![\w\]])\d{3}-\d{2}-\d{4}(?![\w\[])/g)
  },
  {
    id: 'us-routing',
    priority: 50,
    weight: 5,
    scan: (t) => {
      if (!/\b(routing|ABA|wire|transit)\b/i.test(t)) return 0
      let count = 0
      for (const m of t.matchAll(/(?<![\w\]])\d{9}(?![\w\[])/g)) {
        if (m.index === undefined) continue
        const start = Math.max(0, m.index - 50)
        const end = m.index + m[0].length + 50
        if (/\b(routing|ABA|wire|transit)\b/i.test(t.slice(start, end))) count++
      }
      return count
    }
  },
  {
    id: 'credit-card',
    priority: 50,
    weight: 5,
    scan: (t) => {
      let count = 0
      for (const m of t.matchAll(/(?<![\w\]])\d{13,19}(?![\w\[])/g)) {
        if (luhnValid(m[0])) count++
      }
      return count
    }
  },

  // Priority 60 — aggregate signals (scan returns 1 once if condition met)
  {
    id: 'bulk-email',
    priority: 60,
    weight: 3,
    scan: (t) => {
      // Fast bail-out: no '@' anywhere ⇒ no email matches possible.
      // Bounded quantifiers below (RFC max lengths) prevent catastrophic
      // backtracking on long alphanum runs that lack '@'.
      if (!t.includes('@')) return 0
      const matches = t.match(
        /(?<![a-zA-Z0-9._%+-])(?<!:\/\/[^\s/@]{0,64}:)[a-zA-Z0-9._%+-]{1,64}@[a-zA-Z0-9.-]{1,253}\.[a-z]{2,63}(?!\w|\.[a-zA-Z0-9-]|:[\w.~-]*\/)/g
      )
      return matches && matches.length >= 5 ? 1 : 0
    }
  },
  {
    id: 'csv-structure',
    priority: 60,
    weight: 2,
    scan: (t) => (isCsvLike(t) ? 1 : 0)
  }
]
