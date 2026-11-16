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
- **Name** — the `hometown-core` pattern name (`<vendor-or-family>.<kind>`); core tests assert it matches
- **Placeholder** — the `PLACEHOLDERS` key from `packages/hometown-core/src/placeholders.ts`, or "none" for scoring-only entries

Optional fields:
- **Redaction** — how the match is replaced when that differs from "replace the whole match with the placeholder"
- **Core:** — behavior that `hometown-core` implements and the extension does not yet. Used only while core is ahead of the extension; none remain as of 2026-11-15 (step 2, `docs/superpowers/plans/2026-11-15-extension-on-hometown-core.md`).

**Placeholder-safe boundaries:** a placeholder inserted by one pattern must never create a new match for another on a second pass. Patterns that rely on a word boundary therefore use `(?<![\w\]])` … `(?![\w\[])` instead of bare `\b`, in both core redaction and extension detection,, so a `[REDACTED_*]` placeholder next to a candidate doesn't count as a boundary. `sanitize(sanitize(x)) === sanitize(x)` is a tested property in core.

---

## API Keys

### Anthropic
- **Name:** `anthropic.api_key`
- **Placeholder:** `ANTHROPIC_KEY`
- **Pattern:** `sk-ant-[a-zA-Z0-9_-]{90,}`
- **Weight:** +5
- **Provenance:** Anthropic API key format (public docs)
- **FP risk:** low — `sk-ant-` prefix is distinctive
- **Negative:** `sk-ant-` as a literal substring without sufficient trailing length

### OpenAI (legacy)
- **Name:** `openai.legacy_key`
- **Placeholder:** `OPENAI_KEY`
- **Pattern:** `sk-[a-zA-Z0-9]{48}` — must NOT start with `sk-ant-`, `sk-proj-`, `sk-or-`, `sk_live_`, or `sk_test_`
- **Weight:** +5
- **Provenance:** OpenAI API key format
- **FP risk:** medium — implement with negative lookbehind or ordered alternation so other vendor prefixes are matched first
- **Negative:** any `sk-` prefix that's part of another vendor format

### OpenAI (project keys)
- **Name:** `openai.project_key`
- **Placeholder:** `OPENAI_KEY`
- **Pattern:** `sk-proj-[a-zA-Z0-9_-]{20,}`
- **Weight:** +5
- **FP risk:** low

### OpenRouter
- **Name:** `openrouter.api_key`
- **Placeholder:** `OPENROUTER_KEY`
- **Pattern:** `sk-or-[a-zA-Z0-9_-]{20,}`
- **Weight:** +5
- **FP risk:** low

### AWS Access Key ID
- **Name:** `aws.access_key_id`
- **Placeholder:** `AWS_KEY`
- **Pattern:** `AKIA[0-9A-Z]{16}`
- **Weight:** +5
- **Provenance:** AWS IAM access key format
- **FP risk:** low
- **Negative:** none known. The AWS documentation example `AKIAIOSFODNN7EXAMPLE` **is** redacted (parity with the extension; documented examples are cheap to over-redact).

### AWS Secret Access Key (heuristic, lower confidence)
- **Name:** `aws.secret_proximity`
- **Placeholder:** `AWS_SECRET`
- **Pattern:** `[a-zA-Z0-9/+=]{40}` within 200 characters of `AKIA` OR the case-insensitive word `aws`
- **Weight:** +3, added **once** per paste however many candidates qualify (2026-11-15 hotfix). Per-candidate counting let two benign 40-char runs near "aws" score 6 and open the modal with nothing to remove. On its own it never reaches the threshold of 5.
- **FP risk:** high in isolation — only score when the proximity rule is satisfied
- **Negative:** base64 image data, JWT body segments, arbitrary 40-char hashes
- **Redaction:** strict mode only (`sanitize(text, { strict: true })`). Default redaction would be too noisy for a low-confidence heuristic.
- **Redaction (core, strict mode only):** the anchor is `(?<!\[REDACTED_)\b(?:AKIA|aws)` (case-insensitive), so it never matches the `[REDACTED_AWS_KEY]` / `[REDACTED_AWS_SECRET]` placeholders. The candidate is `(?<![A-Za-z0-9/+=])[A-Za-z0-9/+=]{40}(?![A-Za-z0-9/+=])`, so it never cuts the head off a longer run such as a sha256 or a file path. Candidates must also pass the strict-mode gate in the core design doc §6.3: not pure hex, not a UUID, ≥ 2 character classes, Shannon entropy ≥ 4.0 bits/char.

### AWS Secret Access Key (assignment form)
- **Name:** `aws.secret_assignment`
- **Placeholder:** `AWS_SECRET`
- **Pattern:** `aws_secret_access_key\s*[:=]\s*['"]?([A-Za-z0-9/+=]{40})(?![A-Za-z0-9/+=])` (case-insensitive)
- **Weight:** +5
- **Provenance:** AWS credentials file / environment variable name (`AWS_SECRET_ACCESS_KEY`) with the 40-character secret format
- **FP risk:** low — vendor-specific key name plus exact length
- **Redaction:** the 40-character value only; the key name, separator and quotes are kept
- **Negative:** values of 39 or 41+ characters; `aws_secret_access_key=` with an empty or placeholder value
- **Added:** 2026-11-15 hotfix. Before this, the canonical `AWS_SECRET_ACCESS_KEY=…` line was detected only by the low-confidence proximity heuristic above and never redacted.

### GitHub PAT / OAuth
- **Name:** `github.token`
- **Placeholder:** `GITHUB_TOKEN`
- **Pattern:** `gh[pousr]_[a-zA-Z0-9]{36,}`
- **Weight:** +5
- **Provenance:** GitHub token prefix scheme (`ghp_`, `gho_`, `ghu_`, `ghs_`, `ghr_`)
- **FP risk:** low

### Stripe Live
- **Name:** `stripe.live_key`
- **Placeholder:** `STRIPE_KEY`
- **Pattern:** `sk_live_[a-zA-Z0-9]{24,}`
- **Weight:** +5
- **FP risk:** low

### Stripe Test (EXPLICIT EXCLUSION)
- **Pattern:** `sk_test_[a-zA-Z0-9]{24,}`
- **Weight:** **0**
- **Rationale:** Stripe test keys are designed to be safely shared in docs, examples, and chat. They are NOT a security risk.
- **Placeholder:** none. Never redacted.

### Google API key (Phase A)
- **Name:** `google.api_key`
- **Placeholder:** `GOOGLE_API_KEY`
- **Pattern:** `AIza[0-9A-Za-z_-]{35}`
- **Weight:** +5
- **Provenance:** Google Cloud API key format (public docs)
- **FP risk:** low — `AIza` + exactly 35 chars is distinctive
- **Negative:** prose mention of `AIza` without the full 35-char body

### Slack token (Phase A)
- **Name:** `slack.token`
- **Placeholder:** `SLACK_TOKEN`
- **Pattern:** `xox[abprs]-[A-Za-z0-9-]{10,}`
- **Weight:** +5
- **Provenance:** Slack legacy and OAuth token formats — `xoxb-` (bot), `xoxp-` (user), `xoxa-` (workspace), `xoxr-`/`xoxs-` (legacy SSO)
- **FP risk:** low — prefix + length requirement excludes prose mentions
- **Negative:** `xoxb-` mentioned in documentation without a real payload

### npm token (Phase A)
- **Name:** `npm.token`
- **Placeholder:** `NPM_TOKEN`
- **Pattern:** `npm_[A-Za-z0-9]{36}`
- **Weight:** +5
- **Provenance:** npm publish tokens use this exact 36-char form (npm docs)
- **FP risk:** low
- **Negative:** `npm_` followed by under 36 chars (e.g. `npm_xyz`)

### PyPI token (Phase A)
- **Name:** `pypi.token`
- **Placeholder:** `PYPI_TOKEN`
- **Pattern:** `pypi-AgE[A-Za-z0-9_-]{50,}`
- **Weight:** +5
- **Provenance:** PyPI API tokens begin with `pypi-AgEIcHlwaS5vcmcC...` (8-char distinctive prefix)
- **FP risk:** low

### SendGrid API key (Phase A)
- **Name:** `sendgrid.api_key`
- **Placeholder:** `SENDGRID_KEY`
- **Pattern:** `SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}`
- **Weight:** +5
- **Provenance:** SendGrid API key format (three-segment dotted form)
- **FP risk:** low — exact-length three-part structure

### Twilio API key SID (Phase A)
- **Name:** `twilio.api_key_sid`
- **Placeholder:** `TWILIO_KEY`
- **Pattern:** `\bSK[a-f0-9]{32}\b`
- **Weight:** +5
- **Provenance:** Twilio API Key SID format (uppercase `SK` + 32 hex chars)
- **FP risk:** low — uppercase `SK` distinguishes from the lowercase `sk-` Anthropic/OpenAI prefixes
- **Negative:** lowercase `sk` + 32 hex chars (not a Twilio key)
- **Implemented as:** placeholder-safe boundaries, `(?<![\w\]])SK[a-f0-9]{32}(?![\w\[])`

### Square OAuth credential (Phase A)
- **Name:** `square.oauth`
- **Placeholder:** `SQUARE_TOKEN`
- **Pattern:** `sq0(?:atp|csp)-[A-Za-z0-9_-]{22,43}`
- **Weight:** +5
- **Provenance:** Square OAuth credentials — `sq0atp-` (access token, 22-char body) or `sq0csp-` (client secret, 43-char body)
- **FP risk:** low — uncommon prefix
- **Negative:** other `sq0XXX-` prefixes that aren't access/client (e.g. `sq0foo-`)

### New Relic API key (Phase A)
- **Name:** `newrelic.api_key`
- **Placeholder:** `NEW_RELIC_KEY`
- **Pattern:** `NRAK-[A-Z0-9]{27}`
- **Weight:** +5
- **Provenance:** New Relic User API key format (`NRAK-` prefix + 27 uppercase/digits)
- **FP risk:** low

### PEM private key block (Phase A)
- **Name:** `pem.private_key_block`
- **Placeholder:** `PRIVATE_KEY`
- **Pattern:** `-----BEGIN (?:[A-Z][A-Z0-9]* )*PRIVATE KEY( BLOCK)?-----[\s\S]*?-----END (?:[A-Z][A-Z0-9]* )*PRIVATE KEY( BLOCK)?-----`
- **Weight:** +5
- **Provenance:** PEM-encoded SSH/RSA/DSA/EC/PKCS#8/PGP private keys
- **FP risk:** very low — requires matched BEGIN + END pair, so prose mentioning only the BEGIN line stays silent. Sanitization redacts the entire multi-line body.
- **Negative:** `-----BEGIN CERTIFICATE-----` (public material, not a private key); prose that mentions the BEGIN marker without an END
- **Fixed (2026-11-15 hotfix):** the label is now zero or more space-terminated words before `PRIVATE KEY`. The previous `[A-Z][A-Z0-9 ]*PRIVATE KEY` required at least one character before `PRIVATE`, so plain PKCS#8 `-----BEGIN PRIVATE KEY-----`, the most common format (OpenSSL default, most cloud consoles), was never detected or redacted. Each word ends in exactly one space, so the repetition is unambiguous and linear.

### Database connection string with credentials (Phase A)
- **Name:** `db.connection_string`
- **Placeholder:** `DB_URI`
- **Pattern:** `(?:postgres(?:ql)?|mongodb(?:\+srv)?|mysql|rediss?):\/\/[^:@/\s]+:([^@/\s]+)@\S+` where the captured password segment is ≥6 chars AND doesn't match the placeholder set: `^(pass(?:word)?|secret|user(?:name)?|admin|your[-_]?password|<[^>]*>|\$\{[^}]*\}|\{[^}]*\}|x{3,}|\.{3,})$/i`
- **Weight:** +5
- **Provenance:** Common URI-form DB connection strings used by libpq, MongoDB drivers, MySQL clients, and Redis clients
- **FP risk:** medium without the placeholder filter — `.env.example` files almost always use `:pass@` or `:<password>@`. With the placeholder filter applied, FP rate drops to effectively zero.
- **Negative:** `postgres://user:pass@host:5432/db`, `mongodb+srv://admin:<password>@cluster.mongodb.net`, `postgres://host:5432/db` (no credentials embedded)

### Generic JWT
- **Name:** `jwt.generic`
- **Placeholder:** `JWT`
- **Pattern:** `(?<![A-Za-z0-9_-])eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+`
- **Weight:** +3
- **FP risk:** medium — JWTs are commonly shared in dev contexts; weight kept lower to avoid friction
- **Performance (2026-11-15 hotfix):** the leading lookbehind is required. Without it, a run like `eyJeyJeyJ…` restarts the match at every `eyJ` and backtracks across the whole run each time: quadratic, ~1,170 ms on 50 KB. With it, a match can only start at a token boundary, so the same input takes under 1 ms.
- **Negative:** 50 KB of repeated `eyJ` with no dots (must not match and must finish fast)
- **Implemented as:** placeholder-safe lookbehind `(?<![A-Za-z0-9_\-\]])`, which also rejects `]`. Found by core's idempotency harness: in `AIza…<35>eyJ…` (a Google key glued to a JWT), the JWT is skipped on pass 1, the Google key is redacted, and the placeholder's `]` would then let the JWT match on pass 2.
- **Known limitation:** a JWT glued directly to a preceding token (no separator) is not matched. This is the cost of the linear-time fix, and it's consistent with the under-detection bias.
- **Open item:** core design doc §6.6 lists "JWT-shaped payloads with public claims" as a benign false-positive guard. That can't be decided deterministically without decoding the payload, so every JWT is redacted (parity with the extension) until a decision is recorded here.

### Generic high-entropy secret (low-confidence catch-all)
- **Name:** `generic.secret_assignment`
- **Placeholder:** `SECRET`
- **Pattern:** assignment-style match: `(api[_-]?key|secret|token|password)\s*[:=]\s*['"]?[a-zA-Z0-9_-]{20,}['"]?` (case-insensitive)
- **Weight:** +2
- **FP risk:** medium — covers obvious assignments without overlapping vendor-specific patterns
- **Redaction (2026-11-15 hotfix):** replace the **entire** value run (`[a-zA-Z0-9_-]{20,}`) and keep the `key =` prefix and any quotes. An upper bound on the value length must not be used. The previous `{20,256}` bound redacted the first 256 characters and left the rest of a longer secret visible.
- **Negative:** a value of 19 characters or fewer

---

## PII

### Bulk Email List
- **Name:** `pii.bulk_email`
- **Placeholder:** `EMAIL_LIST`
- **Pattern:** 5+ matches of `(?<![a-zA-Z0-9._%+-])(?<!:\/\/[^\s/@]{0,64}:)[a-zA-Z0-9._%+-]{1,64}@[a-zA-Z0-9.-]{1,253}\.[a-z]{2,63}` within a single paste. The bounded quantifiers (RFC 5321 local-part / domain / label maxima) are required: they prevent catastrophic backtracking on long runs that lack `@`.
- **Weight:** +3 (added once if the count threshold is reached — NOT per email)
- **Redaction:** once the threshold is met, comma- or semicolon-separated runs collapse into a single placeholder, then any remaining standalone emails are each replaced.
- **Implemented as:** append `(?!\w|\.[a-zA-Z0-9-]|:[\w.~-]*\/)` to the email regex. Approved 2026-11-15; narrowed the same day after review.
  - `:` followed by a `/`-containing path excludes SSH remotes (`git@github.com:org/repo.git`, `git@gitlab.example.com:group/sub/repo.git`).
  - `\w` and `\.<label>` stop the domain from backtracking to a shorter match (`git@gitlab.example` inside a longer host).
  - Credential lists (`user@example.com:Hunter2pass`) and YAML (`a@b.com: admin`) still count. The first version, `(?![:\w])`, wrongly dropped them.
  - Known limit: a password containing `/` right after `email:` is treated like a path and the email is not counted.
- **Start boundary (2026-11-15 hotfix):** the two leading lookbehinds are required.
  - `(?<![a-zA-Z0-9._%+-])` makes a match start only where a local part can begin. Without it, every position in a long run of local-part characters restarts a 64-char scan: ~20-40 ms on 50 KB of `a@a.a.a…`, which breaks the extension's one-animation-frame budget. With it, the same input takes ~0.2 ms.
  - `(?<!:\/\/[^\s/@]{0,64}:)` rejects the password position of URL credentials, so `postgres://user:pass@db.example.com/prod` is not counted as an email.
  - `mailto:`, `<…>`, quoted, `email:…` and comma/semicolon lists still match. A local part glued to more than 64 preceding characters no longer matches; that is not a valid address anyway.
- **Negative:** 4 or fewer emails; 5 SSH remotes (`git@host:org/repo`); 5 placeholder-password DB URLs (`postgres://user:pass@db.example.com/prod`); 10 KB with no `@`, and 50 KB of `a@a.a.a…` (must finish fast)

### US SSN
- **Name:** `pii.us_ssn`
- **Placeholder:** `SSN`
- **Pattern:** `\b\d{3}-\d{2}-\d{4}\b`
- **Weight:** +5
- **FP risk:** medium — some phone-number formats can resemble. Word boundary required.
- **Implemented as:** placeholder-safe boundaries, `(?<![\w\]])\d{3}-\d{2}-\d{4}(?![\w\[])`
- **Negative:** `555-1234`, `(512) 555-0100`

### Credit Card (Luhn-validated)
- **Name:** `pii.credit_card`
- **Placeholder:** `CREDIT_CARD`
- **Pattern:** 13–19 digit run that passes the Luhn checksum
- **Weight:** +5
- **FP risk:** low — Luhn validation eliminates most accidental FPs
- **Implemented as:** candidate `(?<![\w\]])\d{13,19}(?![\w\[])`, then Luhn
- **Negative:** a 16-digit run that fails Luhn

### US Routing Number
- **Name:** `pii.us_routing`
- **Placeholder:** `ROUTING_NUMBER`
- **Pattern:** `\b\d{9}\b` near keywords `routing`, `ABA`, `wire`, `transit` (case-insensitive, within 50 chars)
- **Weight:** +5
- **FP risk:** medium without proximity rule, low with it
- **Implemented as:** candidate `(?<![\w\]])\d{9}(?![\w\[])`. The keyword test uses `\b(routing|ABA|wire|transit)\b` within 50 characters on either side.
- **Negative:** a 9-digit number with no keyword within 50 characters

---

## Structural Heuristics

### CSV-like Structure
- **Pattern:** 5+ consecutive lines where each line has the same comma count (≥2 commas per line)
- **Weight:** +2
- **Rationale:** Often indicates bulk customer / data dump
- **FP risk:** medium — code, config, and legitimate data also use CSV; weight kept low
- **Placeholder:** none. **Redaction:** none; this is a scoring signal with no substring to redact. Not ported to `hometown-core`.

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
