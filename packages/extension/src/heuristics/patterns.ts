// Canonical detection patterns — source of truth is docs/specs/detection_patterns.md.
// Each pattern has a numeric priority; lower runs first. Priority documents
// evaluation order so future, more-generic patterns don't shadow specific
// vendor prefixes. Scoring itself is additive — priority does not affect
// the final score, only iteration order and audit-readability.

export type Pattern = {
  id: string
  priority: number
  weight: number
  scan: (text: string) => number
}

function countMatches(text: string, regex: RegExp): number {
  return text.match(regex)?.length ?? 0
}

function luhnValid(num: string): boolean {
  let sum = 0
  let alt = false
  for (let i = num.length - 1; i >= 0; i--) {
    let n = parseInt(num[i], 10)
    if (alt) {
      n *= 2
      if (n > 9) n -= 9
    }
    sum += n
    alt = !alt
  }
  return sum % 10 === 0
}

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
      countMatches(t, /eyJ[a-zA-Z0-9_-]+\.eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/g)
  },
  {
    id: 'aws-secret',
    priority: 40,
    weight: 3,
    scan: (t) => {
      // Fast bail-out: no AKIA/aws context anywhere ⇒ no proximity hit possible.
      if (!/AKIA|aws/i.test(t)) return 0
      let count = 0
      for (const m of t.matchAll(/[a-zA-Z0-9/+=]{40}/g)) {
        if (m.index === undefined) continue
        const start = Math.max(0, m.index - 200)
        const end = m.index + m[0].length + 200
        if (/AKIA|aws/i.test(t.slice(start, end))) count++
      }
      return count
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
    scan: (t) => countMatches(t, /\b\d{3}-\d{2}-\d{4}\b/g)
  },
  {
    id: 'us-routing',
    priority: 50,
    weight: 5,
    scan: (t) => {
      if (!/\b(routing|ABA|wire|transit)\b/i.test(t)) return 0
      let count = 0
      for (const m of t.matchAll(/\b\d{9}\b/g)) {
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
      for (const m of t.matchAll(/\b\d{13,19}\b/g)) {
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
        /[a-zA-Z0-9._%+-]{1,64}@[a-zA-Z0-9.-]{1,253}\.[a-z]{2,63}/g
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
