# Data Models & Storage

## General Rules
- All stored objects MUST include `schemaVersion`
- Storage backend: `chrome.storage.local` ONLY (Phase 1–2)
- No sensitive raw content (clipboard payloads, page contents) may be stored
- No telemetry logs
- No `localStorage`, no `IndexedDB`, no `cookies` for extension state

---

## Fingerprint Model

```json
{
  "schemaVersion": 1,
  "fingerprint": {
    "stable": {
      "hardwareConcurrency": 8,
      "platform": "MacIntel",
      "timezone": "America/Chicago"
    },
    "semiStable": {
      "webglRenderer": "...",
      "webglVendor": "...",
      "canvasHash": "...",
      "audioContextHash": "...",
      "screen": { "width": 2560, "height": 1440, "colorDepth": 30 }
    }
  },
  "hash": "sha256:...",
  "anchoredAt": 1715000000000
}
```

---

## Config Model

```json
{
  "schemaVersion": 1,
  "protectedDomains": [
    "stripe.com",
    "quickbooks.intuit.com",
    "mail.google.com",
    "outlook.office.com",
    "salesforce.com"
  ],
  "aiDomains": [
    "chatgpt.com",
    "chat.openai.com",
    "claude.ai",
    "gemini.google.com",
    "aistudio.google.com",
    "copilot.microsoft.com",
    "perplexity.ai",
    "notion.so"
  ],
  "scoreThreshold": 5,
  "enabled": true,
  "trustedDomains": [],
  "userWatchedDomains": []
}
```

`trustedDomains` is the per-host allowlist for the Clipboard Sanitizer
modal (user adds via the in-modal "Trust this domain" link; sanitizer
runs but suppresses UI on listed hosts).

`userWatchedDomains` is the user-added Watched Domains list (popup
section); the background worker uses `chrome.scripting.registerContentScripts`
to inject the sanitizer on each entry, gated by a `chrome.permissions`
grant per host. See [clipboard_sanitizer.md](./clipboard_sanitizer.md)
§User Watched Domains.

> **Canonical source.** These two domain lists are the single source of truth for `protectedDomains` (Session Anchor scope) and `aiDomains` (Clipboard Sanitizer scope).
>
> No other spec file may redefine them — only reference them by name.

---

## Migration Strategy

### Runtime Flow
On extension startup, `background.ts` reads `schemaVersion` from each stored object:

- **If `stored.schemaVersion < currentVersion`:**
  - Run the registered forward-migration chain (e.g., `v1_to_v2`, then `v2_to_v3`)
  - Write the migrated object back atomically
  - Migration functions must be pure + idempotent
- **If `stored.schemaVersion > currentVersion`** (downgrade scenario — rare):
  - Discard the object and regenerate from scratch
  - Do NOT attempt to downgrade schemas

### Code Layout
- Migrations live in: `packages/extension/src/storage/migrations/`
- One file per step: `v1_to_v2.ts`, `v2_to_v3.ts`, etc.
- Each migration exports a pure function: `(oldObj) => newObj`
- A central `runMigrations(obj)` orchestrator applies them in order

### Testing
- Every migration function has a unit test:
  - Frozen `v(n-1)` input fixture
  - Asserted `v(n)` output
- Tests must run in Vitest under `pnpm test`
- See [ci_and_release.md](./ci_and_release.md) for migration test requirements

---

## Lifecycle Rules
- Stored objects must support:
  - Schema versioning
  - Bounded retention (no infinite growth)
  - Deterministic migrations
  - Rollback safety
  - Safe invalidation during extension upgrade
- On hard schema break, regenerate from scratch — never leave the user in a corrupt state
