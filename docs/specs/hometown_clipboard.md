# HomeTown Clipboard — Specification

## Purpose
Prevent accidental leakage of sensitive data (API keys, PII, financial
data, private keys, DB credentials) into AI tools and bulk-ingestion
interfaces.

---

## Activation Scope
Activates **only** on the approved AI/ingestion domains defined in
[data_models.md](./data_models.md) under `aiDomains`.

- No global clipboard monitoring is permitted
- No web-wide paste interception
- Content scripts must be statically declared in `manifest.json`, scoped
  to approved domains only

---

## Event Model
- Trigger **only** on DOM `paste` events
- No MutationObservers
- No continuous text-area monitoring
- No keystroke or input observation
- No `copy` event interception (out of scope)
- The content script subscribes to `chrome.storage.onChanged` so config
  updates from the popup (toggle, trusted-domain add/remove) propagate
  without page reload

---

## Detection Pipeline
1. Receive paste content from the event
2. Compute `score(text)` via the heuristic scoring engine
   (see [heuristics.md](./heuristics.md))
3. If `riskFromScore(score, threshold) === 'low'` → allow paste to
   proceed silently (no modal, no preventDefault)
4. If `location.hostname ∈ config.trustedDomains` → allow paste to
   proceed silently (the user has explicitly trusted this host)
5. Otherwise → invoke the UX flow below

Pattern set and weights live in
[detection_patterns.md](./detection_patterns.md); this file does NOT
duplicate them.

---

## UX Flow (threshold exceeded, untrusted domain)
1. Pause the paste event (`event.preventDefault()` +
   `event.stopPropagation()`)
2. Compute the highest-priority matching pattern and build a redacted
   preview via `buildPreview(text)` — e.g.
   `{ kind: "Anthropic API key", masked: "sk-ant•••••WXYZ" }`. Some
   detections (bulk email aggregate, CSV structure) produce no preview;
   the preview block is then omitted.
3. Render an inline overlay modal:
   - Open-mode Shadow DOM on a `position: fixed; z-index: 2147483647`
     host element
   - `:host { all: initial }` + all styles inline within the shadow root
     (CSP-safe — no inline scripts, no external assets)
   - Open shadow mode is deliberate: it lets E2E tests inspect the
     modal, and is NOT a security regression because the host page can
     already see and remove the host element regardless of mode
4. Modal contents (top to bottom):
   - **Title:** `This paste may contain secrets`
   - **Tip line:** one short, non-alarmist sentence
   - **Preview block** (when available): a small framed region showing
     the detected `kind` label and a `masked` token
   - **Two action buttons** (right-aligned):
     - **Primary (focused on render):** `Paste anyway` — the
       low-friction default
     - **Secondary:** `Remove sensitive data & paste`
   - **Trust link** (below the buttons, full-width, muted):
     `Trust {hostname} — never warn here again`
5. Resolve to one of three choices and dismiss the modal:
   - **Paste anyway** — click, Enter, or Escape → insert the raw text
     via `insertText(target, text)`
   - **Remove sensitive data & paste** — click → insert
     `sanitize(text)` via `insertText(target, sanitizedText)`
   - **Trust this domain** — click → call
     `storage.addTrustedDomain(hostname)` AND insert raw text (Trust
     acts as Paste anyway + permanent silence on this host)

---

## UX Rules
- Default action is always `Paste anyway`. Focused on render. Enter and
  Escape both resolve to it — the escape hatch matches the primary so a
  confident user makes no decision.
- Never block user workflows; the paste always completes one way or
  another.
- Non-alarmist language only — no `DANGER`, `BLOCKED`, `WARNING`. The
  preview's `kind` label is the only piece of explanatory copy.
- Modal dismisses without trace on any action — no toast, no badge
  change, no popup highlight.
- Complete within one animation frame budget per
  [.claude/rules/extension.md](../../.claude/rules/extension.md)
  Performance.
- No telemetry on user choice — we never record what they picked.
- The preview block (kind + masked token) is the **only** in-product
  explanation surface per
  [ux_philosophy.md](./ux_philosophy.md) §4 — no risk scores, detail
  panels, "view rule" links, or metrics.

---

## User Watched Domains (per-host opt-in for the sanitizer)
The user can extend the built-in `aiDomains` list at runtime by adding
hostnames in the popup's Watch another AI site section. Each addition
triggers a real Chrome native permission prompt — host access is
**not** granted at install time.

- Storage: `config.userWatchedDomains: string[]` in
  `chrome.storage.local`
- Add flow (popup):
  1. User types hostname in the input
  2. Click `Watch` (or press Enter)
  3. Popup validates the hostname locally (must look like an FQDN, not
     already in `aiDomains` or `userWatchedDomains`)
  4. `chrome.permissions.request({ origins: ['https://host/*'] })` →
     Chrome renders its native permission prompt
  5. On approval: write to storage; the background worker sees the
     storage change and calls `chrome.scripting.registerContentScripts`
     for that host with the canonical `content.ts` bundle
  6. On denial: storage and permissions unchanged
- Remove flow (popup):
  1. Click × next to entry
  2. `storage.removeUserWatchedDomain(host)` (background worker
     unregisters the content script on the next sync)
  3. `chrome.permissions.remove({ origins: ['https://host/*'] })` —
     revoking the per-host grant matches the trust contract
- Permission scope: `optional_host_permissions: ['https://*/*']` is the
  capability declaration in the manifest. No host gets access until the
  user grants it per-host through Chrome's native prompt. The wildcard
  is the SET of hosts the user CAN choose from, not the set of hosts
  the extension can actually read.
- The background worker's `syncUserWatchedScripts()` rebuilds the
  registered-script set from storage on every change. Hosts in
  `userWatchedDomains` that lack a `chrome.permissions.contains` grant
  are SKIPPED — if the user revokes the host permission via Chrome's
  extension UI (outside our popup), we honour that revocation on the
  next sync and stop watching the host.

This is opt-in user preference, not learned behaviour. Automated
"detect that the user uses host X and silently start watching it" is
explicitly rejected per
[ux_philosophy.md](./ux_philosophy.md) §6 (the same control-loop
completion instinct that rules out persistent telemetry).

---

## Trusted Domains (per-host allowlist)
The user's escape hatch when the sanitizer would otherwise be
repeatedly annoying on a known-safe host (e.g. an internal LLM proxy).

- Storage shape: `config.trustedDomains: string[]` in
  `chrome.storage.local`
- Add: single click on the modal's
  `Trust {hostname} — never warn here again` link
- Remove: × button next to each entry in the popup's Trusted Domains
  section
- The popup section is hidden entirely when the list is empty (no
  visual clutter on a fresh install)
- The allowlist check runs BEFORE the modal renders, so trusted hosts
  see no UI for any paste

This is a per-user, user-asserted preference — not learned trust.
Automated "auto-trust after N silent pastes" or similar is a
persistent-behavioral-state pattern explicitly rejected by
[ux_philosophy.md](./ux_philosophy.md) §6.

---

## Sanitization
Performed by `sanitize()` from `packages/hometown-core`
(see [heuristics.md](./heuristics.md) §Sanitization). Replacement tokens:
one fixed placeholder per category, `[REDACTED_<CATEGORY>]`, from `hometown-core`'s `PLACEHOLDERS` (e.g. `[REDACTED_ANTHROPIC_KEY]`, `[REDACTED_DB_URI]`, `[REDACTED_PRIVATE_KEY]`, `[REDACTED_SECRET]`, `[REDACTED_SSN]`, `[REDACTED_CREDIT_CARD]`, `[REDACTED_ROUTING_NUMBER]`, `[REDACTED_EMAIL_LIST]`). Each entry in [detection_patterns.md](./detection_patterns.md) names its placeholder. Changed 2026-11-15 from three generic tokens (`[REDACTED_API_KEY]`, `[REDACTED_FINANCIAL_DATA]`, `[REDACTED_EMAIL_LIST]`), so the AI receiving a sanitized paste still knows what kind of value was removed.

Surrounding non-sensitive content is preserved exactly. Sanitization is
idempotent: `sanitize(sanitize(x)) === sanitize(x)`. Placeholder
connection strings (e.g. `postgres://user:pass@localhost/dev`) are NOT
redacted — detection and sanitization share the same placeholder filter
so safe `.env.example` content survives intact.

---

## Data Lifecycle
- Clipboard contents must NEVER be stored to disk
- All processing is transient and in-memory
- No raw paste content may appear in logs, diagnostics, or storage
- No clipboard data may be transmitted over Native Messaging (Phase 3+)

---

## Testability
- Heuristic scoring + sanitization + preview are pure functions —
  see [testing_heuristics.md](./testing_heuristics.md) and
  [testing_sanitization.md](./testing_sanitization.md)
- The FP corpus
  (`packages/extension/src/heuristics/__fixtures__/{safe,sensitive,ambiguous}/`)
  locks in realistic-input behavior with numeric acceptance gates:
  SAFE FP ≤ 2%, SENSITIVE recall ≥ 95%, AMBIGUOUS escalation = 0%
- Playwright E2E specs exercise the modal end-to-end:
  - `tests/e2e/specs/clipboard-sanitizer.spec.ts` — synthetic
    `ClipboardEvent` dispatch (covers the message-passing and
    modal-rendering flow)
  - `tests/e2e/specs/real-paste.spec.ts` — system-clipboard write +
    `Ctrl+V` (the source of truth for "did the textarea actually fill
    the way a user expects")
  - `tests/e2e/specs/trusted-domains.spec.ts` — Trust-link flow +
    popup × removal
