# Detection Patterns — Canonical Source

> **This is the security brain.** Every regex pattern, weight, and false-positive note lives here. The heuristics engine consumes this file; no other spec file may define patterns.

---

## Format Contract
Every entry MUST include:
- **Pattern** — the regex (TypeScript-compatible, no exotic flags)
- **Weight** — integer added to the score on match
- **Provenance** — where this pattern came from (vendor docs, public reference, etc.)
- **FP risk** — low / medium / high, with notes
- **Negative cases** — known strings that look similar but must NOT match

---

## API Keys

### Anthropic
- **Pattern:** `sk-ant-[a-zA-Z0-9_-]{90,}`
- **Weight:** +5
- **Provenance:** Anthropic API key format (public docs)
- **FP risk:** low — `sk-ant-` prefix is distinctive
- **Negative:** `sk-ant-` as a literal substring without sufficient trailing length

### OpenAI (legacy)
- **Pattern:** `sk-[a-zA-Z0-9]{48}` — must NOT start with `sk-ant-`, `sk-proj-`, `sk-or-`, `sk_live_`, or `sk_test_`
- **Weight:** +5
- **Provenance:** OpenAI API key format
- **FP risk:** medium — implement with negative lookbehind or ordered alternation so other vendor prefixes are matched first
- **Negative:** any `sk-` prefix that's part of another vendor format

### OpenAI (project keys)
- **Pattern:** `sk-proj-[a-zA-Z0-9_-]{20,}`
- **Weight:** +5
- **FP risk:** low

### OpenRouter
- **Pattern:** `sk-or-[a-zA-Z0-9_-]{20,}`
- **Weight:** +5
- **FP risk:** low

### AWS Access Key ID
- **Pattern:** `AKIA[0-9A-Z]{16}`
- **Weight:** +5
- **Provenance:** AWS IAM access key format
- **FP risk:** low

### AWS Secret Access Key (heuristic, lower confidence)
- **Pattern:** `[a-zA-Z0-9/+=]{40}` within 200 characters of `AKIA` OR the case-insensitive word `aws`
- **Weight:** +3
- **FP risk:** high in isolation — only score when the proximity rule is satisfied
- **Negative:** base64 image data, JWT body segments, arbitrary 40-char hashes

### AWS Secret Access Key (assignment form)
- **Pattern:** `aws_secret_access_key\s*[:=]\s*['"]?([A-Za-z0-9/+=]{40})(?![A-Za-z0-9/+=])` (case-insensitive)
- **Weight:** +5
- **Provenance:** AWS credentials file / environment variable name (`AWS_SECRET_ACCESS_KEY`) with the 40-character secret format
- **FP risk:** low — vendor-specific key name plus exact length
- **Redaction:** the 40-character value only; the key name, separator and quotes are kept
- **Negative:** values of 39 or 41+ characters; `aws_secret_access_key=` with an empty or placeholder value
- **Added:** 2026-11-15 hotfix. Before this, the canonical `AWS_SECRET_ACCESS_KEY=…` line was detected only by the low-confidence proximity heuristic above and never redacted.

### GitHub PAT / OAuth
- **Pattern:** `gh[pousr]_[a-zA-Z0-9]{36,}`
- **Weight:** +5
- **Provenance:** GitHub token prefix scheme (`ghp_`, `gho_`, `ghu_`, `ghs_`, `ghr_`)
- **FP risk:** low

### Stripe Live
- **Pattern:** `sk_live_[a-zA-Z0-9]{24,}`
- **Weight:** +5
- **FP risk:** low

### Stripe Test (EXPLICIT EXCLUSION)
- **Pattern:** `sk_test_[a-zA-Z0-9]{24,}`
- **Weight:** **0**
- **Rationale:** Stripe test keys are designed to be safely shared in docs, examples, and chat. They are NOT a security risk.

### Google API key (Phase A)
- **Pattern:** `AIza[0-9A-Za-z_-]{35}`
- **Weight:** +5
- **Provenance:** Google Cloud API key format (public docs)
- **FP risk:** low — `AIza` + exactly 35 chars is distinctive
- **Negative:** prose mention of `AIza` without the full 35-char body

### Slack token (Phase A)
- **Pattern:** `xox[abprs]-[A-Za-z0-9-]{10,}`
- **Weight:** +5
- **Provenance:** Slack legacy and OAuth token formats — `xoxb-` (bot), `xoxp-` (user), `xoxa-` (workspace), `xoxr-`/`xoxs-` (legacy SSO)
- **FP risk:** low — prefix + length requirement excludes prose mentions
- **Negative:** `xoxb-` mentioned in documentation without a real payload

### npm token (Phase A)
- **Pattern:** `npm_[A-Za-z0-9]{36}`
- **Weight:** +5
- **Provenance:** npm publish tokens use this exact 36-char form (npm docs)
- **FP risk:** low
- **Negative:** `npm_` followed by under 36 chars (e.g. `npm_xyz`)

### PyPI token (Phase A)
- **Pattern:** `pypi-AgE[A-Za-z0-9_-]{50,}`
- **Weight:** +5
- **Provenance:** PyPI API tokens begin with `pypi-AgEIcHlwaS5vcmcC...` (8-char distinctive prefix)
- **FP risk:** low

### SendGrid API key (Phase A)
- **Pattern:** `SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}`
- **Weight:** +5
- **Provenance:** SendGrid API key format (three-segment dotted form)
- **FP risk:** low — exact-length three-part structure

### Twilio API key SID (Phase A)
- **Pattern:** `\bSK[a-f0-9]{32}\b`
- **Weight:** +5
- **Provenance:** Twilio API Key SID format (uppercase `SK` + 32 hex chars)
- **FP risk:** low — uppercase `SK` distinguishes from the lowercase `sk-` Anthropic/OpenAI prefixes
- **Negative:** lowercase `sk` + 32 hex chars (not a Twilio key)

### Square OAuth credential (Phase A)
- **Pattern:** `sq0(?:atp|csp)-[A-Za-z0-9_-]{22,43}`
- **Weight:** +5
- **Provenance:** Square OAuth credentials — `sq0atp-` (access token, 22-char body) or `sq0csp-` (client secret, 43-char body)
- **FP risk:** low — uncommon prefix
- **Negative:** other `sq0XXX-` prefixes that aren't access/client (e.g. `sq0foo-`)

### New Relic API key (Phase A)
- **Pattern:** `NRAK-[A-Z0-9]{27}`
- **Weight:** +5
- **Provenance:** New Relic User API key format (`NRAK-` prefix + 27 uppercase/digits)
- **FP risk:** low

### PEM private key block (Phase A)
- **Pattern:** `-----BEGIN [A-Z][A-Z0-9 ]*PRIVATE KEY( BLOCK)?-----[\s\S]*?-----END [A-Z][A-Z0-9 ]*PRIVATE KEY( BLOCK)?-----`
- **Weight:** +5
- **Provenance:** PEM-encoded SSH/RSA/DSA/EC/PKCS#8/PGP private keys
- **FP risk:** very low — requires matched BEGIN + END pair, so prose mentioning only the BEGIN line stays silent. Sanitization redacts the entire multi-line body.
- **Negative:** `-----BEGIN CERTIFICATE-----` (public material, not a private key); prose that mentions the BEGIN marker without an END

### Database connection string with credentials (Phase A)
- **Pattern:** `(?:postgres(?:ql)?|mongodb(?:\+srv)?|mysql|rediss?):\/\/[^:@/\s]+:([^@/\s]+)@\S+` where the captured password segment is ≥6 chars AND doesn't match the placeholder set: `^(pass(?:word)?|secret|user(?:name)?|admin|your[-_]?password|<[^>]*>|\$\{[^}]*\}|\{[^}]*\}|x{3,}|\.{3,})$/i`
- **Weight:** +5
- **Provenance:** Common URI-form DB connection strings used by libpq, MongoDB drivers, MySQL clients, and Redis clients
- **FP risk:** medium without the placeholder filter — `.env.example` files almost always use `:pass@` or `:<password>@`. With the placeholder filter applied, FP rate drops to effectively zero.
- **Negative:** `postgres://user:pass@host:5432/db`, `mongodb+srv://admin:<password>@cluster.mongodb.net`, `postgres://host:5432/db` (no credentials embedded)

### Generic JWT
- **Pattern:** `(?<![A-Za-z0-9_-])eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+`
- **Weight:** +3
- **FP risk:** medium — JWTs are commonly shared in dev contexts; weight kept lower to avoid friction
- **Performance (2026-11-15 hotfix):** the leading lookbehind is required. Without it, a run like `eyJeyJeyJ…` restarts the match at every `eyJ` and backtracks across the whole run each time: quadratic, ~1,170 ms on 50 KB. With it, a match can only start at a token boundary, so the same input takes under 1 ms.
- **Negative:** 50 KB of repeated `eyJ` with no dots (must not match and must finish fast)

### Generic high-entropy secret (low-confidence catch-all)
- **Pattern:** assignment-style match: `(api[_-]?key|secret|token|password)\s*[:=]\s*['"]?[a-zA-Z0-9_-]{20,}['"]?` (case-insensitive)
- **Weight:** +2
- **FP risk:** medium — covers obvious assignments without overlapping vendor-specific patterns
- **Redaction (2026-11-15 hotfix):** replace the **entire** value run (`[a-zA-Z0-9_-]{20,}`) and keep the `key =` prefix and any quotes. An upper bound on the value length must not be used. The previous `{20,256}` bound redacted the first 256 characters and left the rest of a longer secret visible.
- **Negative:** a value of 19 characters or fewer

---

## PII

### Bulk Email List
- **Pattern:** 5+ matches of `[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-z]{2,}` within a single paste
- **Weight:** +3 (added once if the count threshold is reached — NOT per email)

### US SSN
- **Pattern:** `\b\d{3}-\d{2}-\d{4}\b`
- **Weight:** +5
- **FP risk:** medium — some phone-number formats can resemble. Word boundary required.

### Credit Card (Luhn-validated)
- **Pattern:** 13–19 digit run that passes the Luhn checksum
- **Weight:** +5
- **FP risk:** low — Luhn validation eliminates most accidental FPs

### US Routing Number
- **Pattern:** `\b\d{9}\b` near keywords `routing`, `ABA`, `wire`, `transit` (case-insensitive, within 50 chars)
- **Weight:** +5
- **FP risk:** medium without proximity rule, low with it

---

## Structural Heuristics

### CSV-like Structure
- **Pattern:** 5+ consecutive lines where each line has the same comma count (≥2 commas per line)
- **Weight:** +2
- **Rationale:** Often indicates bulk customer / data dump
- **FP risk:** medium — code, config, and legitimate data also use CSV; weight kept low

---

## False-Positive Budget

- **Target:** fewer than 1 in 500 benign pastes triggers the modal
- **Measurement corpus:** 1000 benign pastes captured from real developer workflows. Test fixtures live alongside `heuristics.test.ts`.
- **Review cadence:** before any pattern addition, weight change, or threshold adjustment, re-run the FP corpus and verify the rate stays below budget.

---

## Adding New Patterns

1. Add the entry above with all 5 required fields (pattern, weight, provenance, FP risk, negative)
2. Add at least 1 positive AND 1 negative test case in [testing_heuristics.md](./testing_heuristics.md)
3. Re-run the FP corpus locally
4. If FP rate exceeds budget, reduce weight or add a proximity rule
5. Commit the pattern + tests together in a single PR
