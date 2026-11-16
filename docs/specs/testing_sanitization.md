# Test Specification — Sanitization Engine

## Framework Requirement
- **Framework:** Vitest (mandatory)
- **Command:** `pnpm test`
- **Assertion style:** exact string equality (`toBe`), NOT regex / contains

---

## Where these run
The sanitizer is `sanitize()` in `packages/hometown-core`. Its own suite covers every pattern, pairwise idempotency and the labeled corpus. The extension keeps S1–S10 as contract tests of what its "Remove sensitive data & paste" path produces. Placeholders are referenced through `PLACEHOLDERS`, not hard-coded (Playwright e2e specs excepted, because they resolve the built extension).

## Core Constraint
Sanitization must replace sensitive tokens **without** corrupting surrounding structure (whitespace, CSV boundaries, markdown, code fences, unicode).

---

## Required Test Cases

### S1. CSV Structural Integrity
- **Input:** `id,name,api_key,status\n1,Stephen,sk-ant-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA,active`
- **Expected:** `id,name,api_key,status\n1,Stephen,[REDACTED_ANTHROPIC_KEY],active`

### S2. Sentence Boundary Integrity
- **Input:** `Please use key sk-ant-AAAA...(90 chars total)... to authenticate.`
- **Expected:** `Please use key [REDACTED_ANTHROPIC_KEY] to authenticate.`

### S3. Idempotency
- **Input:** text already containing `[REDACTED_ANTHROPIC_KEY]`
- **Expected:** exact same string returned, no nested wrapping (e.g., NOT `[REDACTED_ANTHROPIC_KEY[REDACTED_ANTHROPIC_KEY]]`)

### S4. Mixed Content Preservation
- **Input:** paragraph containing API key + bulk email list (5+ emails) + plain prose
- **Expected:**
  - Key → `[REDACTED_ANTHROPIC_KEY]`
  - Emails → `[REDACTED_EMAIL_LIST]` (consolidated single token)
  - Plain prose preserved verbatim, character-for-character

### S5. Boundary Positions
- **Input:** three variants — key at start of string / end of string / followed by punctuation
- **Expected:** each redacted correctly without consuming adjacent characters or punctuation

### S6. Unicode Preservation
- **Input:** API key surrounded by non-ASCII text (e.g., `这是 sk-ant-AAAA...(90 chars)... 密钥`)
- **Expected:** key redacted; surrounding unicode characters preserved exactly (no encoding corruption, no byte-level shift)

### S7. Multiple Redactions in Single Pass
- **Input:** two distinct API keys + one SSN in a single string, separated by prose
- **Expected:** all three redacted in one pass; prose between them preserved verbatim; correct ordering maintained

### S8. Markdown Code Fence Preservation
- **Input:** API key inside a triple-backtick fenced code block
- **Expected:** key redacted; fence delimiters preserved exactly

### S9. SSN Redaction
- **Input:** `Customer SSN: 123-45-6789, please verify.`
- **Expected:** `Customer SSN: [REDACTED_SSN], please verify.`

### S10. Determinism
- **Input:** same string, sanitized 100 times
- **Expected:** identical output every call

---

## Completion Criteria
- All assertions use exact string equality
- No formatting drift
- No double-redaction
- No unicode corruption
- All cases pass via `pnpm test`
