// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: Database connection string with credentials
// Pattern:  (?:postgres(?:ql)?|mongodb(?:\+srv)?|mysql|rediss?):\/\/[^:@/\s]+:([^@/\s]+)@\S+
//           redacted only when the password segment is >= 6 chars AND is not
//           a documentation placeholder (DB_PASSWORD_PLACEHOLDER below)
// Provenance: URI-form connection strings (libpq, MongoDB, MySQL, Redis clients)
// FP risk:  medium without the placeholder filter (.env.example files almost
//           always use :pass@ or :<password>@); effectively zero with it
//
// The whole URL is replaced (scheme, user, host and database too), so it runs
// before the generic secret pattern can grab only the password.
import { PLACEHOLDERS } from '../placeholders.js'
import type { RegexPattern } from './index.js'

const DB_PASSWORD_PLACEHOLDER =
  /^(pass(?:word)?|secret|user(?:name)?|admin|your[-_]?password|<[^>]*>|\$\{[^}]*\}|\{[^}]*\}|x{3,}|\.{3,})$/i

export const dbConnectionStringPattern: RegexPattern = Object.freeze({
  kind: 'regex',
  name: 'db.connection_string',
  matcher: /(?:postgres(?:ql)?|mongodb(?:\+srv)?|mysql|rediss?):\/\/[^:@/\s]+:([^@/\s]+)@\S+/g,
  placeholder: PLACEHOLDERS.DB_URI,
  replace(match: string, groups: readonly string[]): string {
    const password = groups[0] ?? ''
    if (password.length < 6 || DB_PASSWORD_PLACEHOLDER.test(password)) return match
    return PLACEHOLDERS.DB_URI
  }
} as const)
