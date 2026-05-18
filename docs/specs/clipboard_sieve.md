# Clipboard Sieve Specification

## Purpose
Prevent accidental leakage of sensitive data (API keys, PII, financial data) into AI tools and bulk-ingestion interfaces.

---

## Activation Scope
Activates **only** on the approved AI/ingestion domains defined in [data_models.md](./data_models.md) under `aiDomains`.

- No global clipboard monitoring is permitted
- No web-wide paste interception
- Content scripts must be statically declared in `manifest.json`, scoped to approved domains only

---

## Event Model
- Trigger **only** on DOM `paste` events
- No MutationObservers
- No continuous text-area monitoring
- No keystroke or input observation
- No `copy` event interception (out of scope)

---

## Detection Pipeline
1. Receive paste content from the event
2. Run heuristic scoring engine (see [heuristics.md](./heuristics.md))
3. If score ≥ threshold → invoke UX flow below; otherwise allow paste to proceed silently

The actual regex patterns and weights are defined in [detection_patterns.md](./detection_patterns.md). This file does NOT duplicate them.

---

## UX Flow (threshold exceeded)
1. Temporarily pause the paste event (`event.preventDefault()`)
2. Render inline overlay modal:
   - Shadow DOM isolation
   - CSP-safe (no inline scripts, no external assets)
   - All styling inline within Shadow DOM
3. Present two options:
   - `[ Continue Paste ]` — **default action**
   - `[ Sanitize & Paste ]`
4. On selection:
   - **Continue Paste:** dismiss modal, programmatically paste original content
   - **Sanitize & Paste:** dismiss modal, run sanitization (see [heuristics.md](./heuristics.md)), paste sanitized result

---

## UX Rules
- Default action is always `Continue Paste`
- Never block user workflows
- Non-alarmist language only
- Modal must dismiss without trace on either action
- Complete within one animation frame budget
- No telemetry on user choice — we don't record what they picked

---

## Sanitization
Performed by the sanitization engine (see [heuristics.md](./heuristics.md) §Sanitization). Replacement tokens:
- API keys → `[REDACTED_API_KEY]`
- Bulk email lists → `[REDACTED_EMAIL_LIST]`
- Financial / SSN / card / routing data → `[REDACTED_FINANCIAL_DATA]`

Surrounding non-sensitive content must be preserved exactly.

---

## Data Lifecycle
- Clipboard contents must NEVER be stored to disk
- All processing is transient and in-memory
- No raw paste content may appear in logs, diagnostics, or storage
- No clipboard data may be transmitted over Native Messaging (Phase 3+)

---

## Testability
See [testing_sanitization.md](./testing_sanitization.md) and [testing_heuristics.md](./testing_heuristics.md). Both scoring and sanitization must be pure functions.
