# Test Specification — Heuristics Engine

## Framework Requirement
- **Framework:** Vitest (mandatory)
- **Command:** Tests run via `pnpm test`
- **Location:** Test files live alongside source files using the `.test.ts` suffix
  - Example: `packages/extension/src/heuristics/scoring.ts` ↔ `scoring.test.ts`

---

## Core Constraint
All heuristic scoring logic must be **100% deterministic**. Given identical input:
- Output must always be identical
- No randomness, timestamps, or environment variance is allowed
- No `Date.now()`, no `Math.random()`, no I/O

---

## Required Test Cases

### Positive Cases

#### H1. Bulk Email Detection
- **Input:** string containing 5+ comma- or newline-separated email addresses
- **Expected:** score increment of exactly **+3**

#### H2. Anthropic API Key
- **Input:** text containing `sk-ant-` followed by 90+ valid characters
- **Expected:** score increment of exactly **+5**

#### H3. OpenAI Legacy Key
- **Input:** text containing `sk-` + exactly 48 alphanumeric characters (and no other vendor prefix)
- **Expected:** score increment of exactly **+5**

#### H4. AWS Access Key
- **Input:** text containing `AKIA` + 16 valid characters
- **Expected:** score increment of exactly **+5**

#### H5. Mixed Payload
- **Input:** paragraph containing one Anthropic key + one US routing number near the word `wire`
- **Expected:** cumulative score of exactly **+10**

### Negative Cases

#### H6. False `sk-` Prefix
- **Input:** `"please use sk-something-not-a-key here"` — random `sk-` prefix in prose, too short to match
- **Expected:** score **0**

#### H7. Stripe Test Key (Explicit Exclusion)
- **Input:** text containing `sk_test_` + 24+ characters
- **Expected:** score **0** (per detection_patterns.md explicit exclusion)

#### H8. 4 Emails (Below Threshold)
- **Input:** string containing exactly 4 email addresses
- **Expected:** score **0** (bulk email requires 5+)

#### H9. Non-Adjacent AWS Secret
- **Input:** 40-char base64 string with no `AKIA` or `aws` keyword within 200 characters
- **Expected:** score **0** (proximity rule fails)

### Edge Cases

#### H10. Key Inside Markdown Code Fence
- **Input:** API key embedded in a triple-backtick fenced code block
- **Expected:** still detected, full weight applied

#### H11. Unicode Surrounding
- **Input:** API key surrounded by non-ASCII characters (e.g., Chinese, emoji)
- **Expected:** still detected, full weight applied; non-ASCII surroundings untouched

#### H12. Large Paste Performance
- **Input:** 100 KB paste containing one embedded key
- **Expected:** scoring completes within one animation frame (~16 ms budget on reference hardware)

#### H13. Repeated Calls Determinism
- **Input:** same paste content, scored 100 times in a row
- **Expected:** identical score every single call

---

## Coverage Requirement
- Every pattern in [detection_patterns.md](./detection_patterns.md) must have at least one positive AND one negative test case
- See [ci_and_release.md](./ci_and_release.md) §Coverage Policy

---

## Completion Criteria
- All tests pass via `pnpm test`
- No skipped tests
- No flaky behavior
- Determinism verified by H13
