# Heuristics Engine — Scoring & Sanitization

## Purpose
Pure deterministic functions for scoring paste content and sanitizing it.

The **patterns and weights** themselves live in [detection_patterns.md](./detection_patterns.md). This file specifies the *engine* that consumes them.

---

## Scoring Engine

### Contract
- **Input:** `string` (paste contents)
- **Output:** `number` (sum of all matched pattern weights)
- **Pure function** — identical input must always produce identical output
- No randomness, no timestamps, no external state
- No `Date.now()`, no `Math.random()`, no I/O

### Algorithm
1. Load patterns from `detection_patterns.md` (compiled at build time)
2. For each pattern, test against the input
3. For each match, add the pattern's weight to the running score
4. Return the final integer score

### Threshold
- Default trigger threshold: **score ≥ 5**
- Bias: conservative (under-detection preferred over false positives per CLAUDE.md §9)
- Threshold may be adjusted in `chrome.storage.local` config (see [data_models.md](./data_models.md))

---

## Sanitization Engine

### Contract
- **Input:** `string`
- **Output:** `string` with sensitive tokens replaced by canonical redaction markers
- **Pure function** — same input always produces same output
- **Idempotent** — `sanitize(sanitize(x)) === sanitize(x)`
- **Structure-preserving** — whitespace, CSV boundaries, markdown, code fences, unicode must be preserved exactly

### Replacement Tokens
Implemented by `sanitize()` in `packages/hometown-core` (the extension's "Remove sensitive data & paste" path calls it): one fixed placeholder per category, `[REDACTED_<CATEGORY>]`, from `hometown-core`'s `PLACEHOLDERS` (e.g. `[REDACTED_ANTHROPIC_KEY]`, `[REDACTED_DB_URI]`, `[REDACTED_PRIVATE_KEY]`, `[REDACTED_SECRET]`, `[REDACTED_SSN]`, `[REDACTED_CREDIT_CARD]`, `[REDACTED_ROUTING_NUMBER]`, `[REDACTED_EMAIL_LIST]`). Each entry in [detection_patterns.md](./detection_patterns.md) names its placeholder. Changed 2026-11-15 from three generic tokens (`[REDACTED_API_KEY]`, `[REDACTED_FINANCIAL_DATA]`, `[REDACTED_EMAIL_LIST]`), so the AI receiving a sanitized paste still knows what kind of value was removed.

### Rules
- Never store raw clipboard data
- Never wrap already-redacted markers in nested redactions
- Replacements must be regex-anchored to avoid corrupting adjacent characters (especially unicode)
- Multi-byte characters adjacent to matches must be preserved byte-for-byte

---

## Testing Requirements
- Every pattern in [detection_patterns.md](./detection_patterns.md) must have **at least one positive AND one negative test case** in the heuristics test suite
- See [testing_heuristics.md](./testing_heuristics.md) (scoring)
- See [testing_sanitization.md](./testing_sanitization.md) (sanitization)
- Tests must be deterministic and run in Vitest under `pnpm test`
