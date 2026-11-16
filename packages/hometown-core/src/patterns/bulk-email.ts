// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: Bulk email list
// Pattern:  5+ matches of
//           (?<![a-zA-Z0-9._%+-])(?<!:\/\/[^\s/@]{0,64}:)[a-zA-Z0-9._%+-]{1,64}@[a-zA-Z0-9.-]{1,253}\.[a-z]{2,63}(?!\w|\.[a-zA-Z0-9-]|:[\w.~-]*\/)
//           in the whole input
// Provenance: RFC 5321 local-part / domain / label length maxima
// FP risk:  medium; threshold of 5 keeps single contacts in prose untouched
//
// Bounded quantifiers and the start-boundary lookbehind are REQUIRED: they
// keep the scan linear on long runs (spec, 2026-11-15 hotfix). The second
// lookbehind skips the password position of URL credentials. The trailing
// lookahead excludes SSH remotes (email + ':' + a path containing '/') and
// stops the domain from backtracking to a shorter match. Credential lists
// (user@x.com:password) and YAML (a@b.com: admin) still count.
// Redaction: once the threshold is met, comma/semicolon-separated runs
// collapse into ONE placeholder, then remaining standalone emails are each
// replaced. Runs LAST: the threshold counts emails in the whole input.
import { PLACEHOLDERS } from '../placeholders.js'
import type { ThresholdPattern } from './index.js'

const EMAIL_SOURCE =
  '(?<![a-zA-Z0-9._%+-])(?<!:\\/\\/[^\\s/@]{0,64}:)' +
  '[a-zA-Z0-9._%+-]{1,64}@[a-zA-Z0-9.-]{1,253}\\.[a-z]{2,63}(?!\\w|\\.[a-zA-Z0-9-]|:[\\w.~-]*\\/)'
const EMAIL = new RegExp(EMAIL_SOURCE, 'g')
const EMAIL_LIST = new RegExp(`${EMAIL_SOURCE}(?:\\s*[,;]\\s*${EMAIL_SOURCE})+`, 'g')
const THRESHOLD = 5

export const bulkEmailPattern: ThresholdPattern = Object.freeze({
  kind: 'threshold',
  name: 'pii.bulk_email',
  placeholder: PLACEHOLDERS.EMAIL_LIST,
  apply: (text: string): string => {
    if (!text.includes('@')) return text
    if ((text.match(EMAIL) ?? []).length < THRESHOLD) return text
    return text.replace(EMAIL_LIST, PLACEHOLDERS.EMAIL_LIST).replace(EMAIL, PLACEHOLDERS.EMAIL_LIST)
  }
} as const)
