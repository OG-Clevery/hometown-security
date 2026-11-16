// Builds a redacted preview of the first sensitive token found in text.
// Used by the HomeTown Clipboard modal so the user can identify *what* was
// detected without re-exposing the full secret.

import { luhnValid } from './luhn'

export type Preview = { kind: string; masked: string }

type Rule = {
  kind: string
  re: RegExp
  validate?: (match: string) => boolean
  mask: (match: string) => string
}

function maskMiddle(token: string): string {
  if (token.length <= 8) return token.slice(0, 1) + '•'.repeat(token.length - 1)
  return token.slice(0, 6) + '•'.repeat(Math.min(8, token.length - 10)) + token.slice(-4)
}

const RULES: ReadonlyArray<Rule> = [
  { kind: 'Anthropic API key', re: /sk-ant-[a-zA-Z0-9_-]{90,}/, mask: maskMiddle },
  { kind: 'OpenAI project key', re: /sk-proj-[a-zA-Z0-9_-]{20,}/, mask: maskMiddle },
  { kind: 'OpenRouter API key', re: /sk-or-[a-zA-Z0-9_-]{20,}/, mask: maskMiddle },
  { kind: 'Stripe live key', re: /sk_live_[a-zA-Z0-9]{24,}/, mask: maskMiddle },
  { kind: 'OpenAI API key', re: /sk-[a-zA-Z0-9]{48}/, mask: maskMiddle },
  { kind: 'AWS access key', re: /AKIA[0-9A-Z]{16}/, mask: maskMiddle },
  { kind: 'GitHub token', re: /gh[pousr]_[a-zA-Z0-9]{36,}/, mask: maskMiddle },
  { kind: 'Google API key', re: /AIza[0-9A-Za-z_-]{35}/, mask: maskMiddle },
  { kind: 'Slack token', re: /xox[abprs]-[A-Za-z0-9-]{10,}/, mask: maskMiddle },
  { kind: 'npm token', re: /npm_[A-Za-z0-9]{36}/, mask: maskMiddle },
  { kind: 'PyPI token', re: /pypi-AgE[A-Za-z0-9_-]{50,}/, mask: maskMiddle },
  { kind: 'SendGrid API key', re: /SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}/, mask: maskMiddle },
  { kind: 'Twilio API key', re: /(?<![\w\]])SK[a-f0-9]{32}(?![\w\[])/, mask: maskMiddle },
  { kind: 'Square OAuth credential', re: /sq0(?:atp|csp)-[A-Za-z0-9_-]{22,43}/, mask: maskMiddle },
  { kind: 'New Relic API key', re: /NRAK-[A-Z0-9]{27}/, mask: maskMiddle },
  {
    kind: 'Private key (PEM)',
    re: /-----BEGIN (?:[A-Z][A-Z0-9]* )*PRIVATE KEY( BLOCK)?-----/,
    mask: (m) => m.replace('BEGIN', 'BEGIN ••• ')
  },
  {
    kind: 'Database connection string',
    re: /(?:postgres(?:ql)?|mongodb(?:\+srv)?|mysql|rediss?):\/\/[^:@/\s]+:[^@/\s]+@[^/\s]+/,
    mask: (m) => {
      // Show scheme + user, mask the password + rest
      const match = m.match(/^([^:]+:\/\/[^:]+:)([^@]+)(@.*)$/)
      if (!match) return m.slice(0, 12) + '•••'
      return match[1] + '•'.repeat(Math.min(8, match[2].length)) + match[3]
    }
  },
  { kind: 'JWT', re: /(?<![A-Za-z0-9_\-\]])eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/, mask: maskMiddle },
  { kind: 'US Social Security Number', re: /(?<![\w\]])\d{3}-\d{2}-\d{4}(?![\w\[])/, mask: () => 'XXX-XX-XXXX' },
  {
    kind: 'Credit card number',
    re: /(?<![\w\]])\d{13,19}(?![\w\[])/,
    validate: luhnValid,
    mask: (m) => `•••• •••• •••• ${m.slice(-4)}`
  }
]

export function buildPreview(text: string): Preview | null {
  for (const r of RULES) {
    const m = r.re.exec(text)
    if (!m) continue
    if (r.validate && !r.validate(m[0])) continue
    return { kind: r.kind, masked: r.mask(m[0]) }
  }
  return null
}
