# @hometown-security/extension

Chrome Manifest V3 browser extension for HomeTown Security.

**Status:** Phase 2 shipped: Session Anchor, HomeTown Clipboard and the popup (watched domains, trusted domains).

## How HomeTown Clipboard decides and redacts
- **Detection (this package):** `src/heuristics/patterns.ts` scores a paste on approved AI domains (and user-watched hosts). At score ≥ 5 the modal opens. `preview.ts` shows a masked sample.
- **Redaction (`@hometown-security/hometown-core`):** "Remove sensitive data & paste" calls core's `sanitize()`, which replaces each secret with a category placeholder: `[REDACTED_ANTHROPIC_KEY]`, `[REDACTED_DB_URI]`, `[REDACTED_PRIVATE_KEY]`, `[REDACTED_SSN]`, `[REDACTED_EMAIL_LIST]` and so on. See core's README for the full registry.
- **Parity:** `consent-parity.test.ts` checks that every detection signal that opened the modal is gone after redaction. The two scoring-only signals are exempt: CSV structure, and the loose AWS-secret heuristic, which adds +3 once.
- **Wiring:** core is a workspace dependency resolved to its TypeScript source through the `hometown-source` export condition (`vite.config.ts`, `tsconfig.json`), so no core build is needed first.
- **Permissions:** `storage`, `tabs`, `webNavigation`, `notifications`, `scripting`; `optional_host_permissions: ['https://*/*']` is granted per host by the user. See CLAUDE.md §10.

**Still duplicated:** detection regexes live here as well as in core (Hard Rule 2). Step 3, a `detect()` API in core, removes them. See `docs/superpowers/plans/2026-11-15-extension-on-hometown-core.md` §8.

## Specifications
- [docs/specs/architecture.md](../../docs/specs/architecture.md)
- [docs/specs/session_anchor.md](../../docs/specs/session_anchor.md)
- [docs/specs/hometown_clipboard.md](../../docs/specs/hometown_clipboard.md)
- [docs/specs/mvp_features.md](../../docs/specs/mvp_features.md)
- [.claude/rules/extension.md](../../.claude/rules/extension.md)
