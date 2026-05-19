// Builds a redacted preview of the first sensitive token found in text.
// Used by the Clipboard Sieve modal so the user can identify *what* was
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
  { kind: 'JWT', re: /eyJ[a-zA-Z0-9_-]+\.eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/, mask: maskMiddle },
  { kind: 'US Social Security Number', re: /\b\d{3}-\d{2}-\d{4}\b/, mask: () => 'XXX-XX-XXXX' },
  {
    kind: 'Credit card number',
    re: /\b\d{13,19}\b/,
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
