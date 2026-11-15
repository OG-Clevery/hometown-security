# `hometown-core` Pattern Port — Implementation Plan

> **Status:** REVISION 2 — APPROVED by founder 2026-11-15 (incl. D8 email lookahead). Extension hotfix shipped first in `485a4ce`.
> **Date:** 2026-11-15
> **Rev 2:** incorporates an independent review of Rev 1 (5 blocking, 6 should-fix, 4 nits; see §9) plus the three founder approvals of 2026-11-15 (JWT regex change, new AWS-secret-assignment pattern, generic-secret tail fix).
> **Predecessor:** [2026-05-24 restructure + core scaffold](./2026-05-24-hometown-suite-restructure-and-core-scaffold.md). Complete; `pnpm verify` green at `6f1bf8b` after `pnpm install`.
> **Scope:** Step 1 of the two follow-ups queued in the predecessor's "Out of scope": port the detection categories into `packages/hometown-core`. Step 2, switching `packages/extension` to consume core, is **out of scope** and gets its own plan.

---

## 1. Goal

Make `hometown-core` a complete, **adversarially safe** redaction engine. Every redaction the extension performs today gets a spec-backed, tested equivalent in `hometown-core/src/patterns/`, and the defects found in review get fixed **in the spec first**, then in core.

**Done means:**
- 24 new pattern files plus the existing Stripe pattern, which makes 25 registered patterns: 24 run by default, 1 is strict-only
- Every pattern file carries the source-of-truth header and has a co-located test file
- `docs/specs/detection_patterns.md` is updated **first** for every behavior change (Hard Rule 2)
- Idempotency holds as a **tested property**, across every pair of categories, in default and strict mode
- No input of 50 KB, adversarial or not, takes ≥ 50 ms in tests; bench target ≤ 30 ms (design doc §6.5)
- The extension's labeled fixture corpus (15 safe / 12 sensitive / 5 ambiguous) passes against core
- `pnpm verify` green after every commit; push after every commit (D7, CLAUDE.md §11)

## 2. Current state (verified 2026-11-15)

| | `packages/extension` | `packages/hometown-core` |
|---|---|---|
| Patterns | 25 in `heuristics/patterns.ts` (detection + weights), plus a parallel regex copy in `heuristics/sanitize.ts` (redaction) | 1 (`stripe.live_key`) |
| Placeholders | 3 generic: `[REDACTED_API_KEY]`, `[REDACTED_FINANCIAL_DATA]`, `[REDACTED_EMAIL_LIST]` | 13 category-specific |
| Gating | redacts only after score ≥ 5 **and** user consent | redacts unconditionally |
| Tests | 135 unit + 22 e2e | 146 |

**Defects found in review that were live in the shipped extension** (FIXED in the extension by hotfix `485a4ce`; this plan builds core with the fixed behavior from the start):
- **JWT regex is quadratic.** 50 KB of `eyJeyJ…` takes ~1,170 ms. This is a DoS against the paste handler, and a sanitizer bypass once the proxy's 10 ms fail-open rule exists.
- **The generic secret assignment leaks the tail.** The `{20,256}` bound redacts the first 256 characters of a longer value and leaves the rest visible.
- **The extension never redacts `AWS_SECRET_ACCESS_KEY=…`.** It only detects it.

The extension defines patterns outside `hometown-core/src/patterns/`, which Hard Rule 2 forbids. Step 2 resolves that; this plan doesn't touch the extension.

## 3. Design decisions

### D1. Pattern shape: regex with an optional replacer, plus a threshold kind for bulk email only

`String.replace(matcher, fn)` already covers value-only replacement, Luhn, placeholder filtering, and proximity, so only bulk email needs a free-form pass over the whole input.

```ts
export type Pattern = RegexPattern | ThresholdPattern

export interface RegexPattern {
  readonly kind: 'regex'
  readonly name: string
  readonly matcher: RegExp                       // must carry /g
  readonly placeholder: string
  readonly strictOnly?: boolean
  /** Optional replacer passed to String.replace. Return the match unchanged to decline. Pure. */
  readonly replace?: (match: string, ...groups: string[]) => string
}

export interface ThresholdPattern {               // bulk email only
  readonly kind: 'threshold'
  readonly name: string
  readonly placeholder: string
  readonly strictOnly?: boolean
  readonly apply: (text: string) => string        // pure, total
}
```

**Regex-state rule (new, enforced by test):** no module-level regex with `/g` or `/y` may be used with `.test()`, `.exec()`, or `.match()` inside a `replace` or `apply` function. Use a non-global regex, or construct a fresh one inside the function. `determinism.test.ts`'s `lastIndex` check can't see inside callbacks, so Task 3 adds a source scan to `package-invariants.test.ts` for `/[gy]` regexes referenced in `.test(`/`.exec(` calls.

`sanitize()`: for each pattern in registry order, skip if `strictOnly && !options?.strict`; otherwise use `text.replace(matcher, replace ?? placeholder)` for `regex` and `apply(text)` for `threshold`.

### D2. Category-specific placeholders

Keep core's one-placeholder-per-category design. Add:

`NPM_TOKEN`, `PYPI_TOKEN`, `SENDGRID_KEY`, `TWILIO_KEY`, `SQUARE_TOKEN`, `NEW_RELIC_KEY`, `PRIVATE_KEY`, `JWT`, `EMAIL_LIST`, `ROUTING_NUMBER`

Design doc §6.4 is updated in lock-step (it says so itself). Whether the extension shows these or keeps its generic three is a step 2 UX decision.

### D3. AWS secret keys: a default assignment pattern plus a hardened strict-only proximity heuristic

**Approved 2026-11-15.**

- **New default pattern `aws.secret_assignment`:** `aws_secret_access_key\s*[:=]\s*['"]?([A-Za-z0-9/+=]{40})(?![A-Za-z0-9/+=])`, case-insensitive. Only the 40-char value is redacted; the key name, `=`, and quotes are kept. High confidence: a vendor-specific key name and an exact length.
- **`aws.secret_proximity` stays strict-only and gets hardened:**
  - **Anchor** excludes placeholders: `(?<!\[REDACTED_)\b(?:AKIA|aws)`, case-insensitive. Without this, `[REDACTED_AWS_KEY]` becomes a new anchor on the next pass and breaks idempotency (review B1).
  - **Candidate** gets full boundaries: `(?<![A-Za-z0-9/+=])[A-Za-z0-9/+=]{40}(?![A-Za-z0-9/+=])`, so it never cuts the head off a sha256 or a long path.
  - **Candidate must also pass the design doc §6.3 strict gate:** not a pure hex string, not a UUID, mixed character set (≥ 2 classes), and Shannon entropy ≥ 4.0 bits/char.

### D4. CSV-structure is not ported

It's a scoring signal with no substring to redact. It stays in the extension's scorer. A `detect()`/`score()` API in core is a separate design doc.

### D5. Registry order

The order follows the extension's `sanitize.ts`, with the new AWS assignment pattern inserted before the generic secret pattern so it wins on `AWS_SECRET_ACCESS_KEY=`.

| # | Name | Kind | Placeholder | Notes |
|---|---|---|---|---|
| 1 | `pem.private_key_block` | regex | `PRIVATE_KEY` | multi-line body first |
| 2 | `db.connection_string` | regex + replace | `DB_URI` | password ≥ 6 chars, not a doc placeholder |
| 3 | `anthropic.api_key` | regex | `ANTHROPIC_KEY` | specific `sk-` prefixes before OpenAI legacy |
| 4 | `openai.project_key` | regex | `OPENAI_KEY` | |
| 5 | `openrouter.api_key` | regex | `OPENROUTER_KEY` | |
| 6 | `stripe.live_key` | regex | `STRIPE_KEY` | *(exists; gains `kind: 'regex'`)* |
| 7 | `openai.legacy_key` | regex | `OPENAI_KEY` | after all `sk-` prefixes |
| 8 | `aws.access_key_id` | regex | `AWS_KEY` | |
| 9 | `github.token` | regex | `GITHUB_TOKEN` | |
| 10 | `jwt.generic` | regex | `JWT` | **new regex, D8** |
| 11 | `google.api_key` | regex | `GOOGLE_API_KEY` | |
| 12 | `slack.token` | regex | `SLACK_TOKEN` | |
| 13 | `npm.token` | regex | `NPM_TOKEN` | |
| 14 | `pypi.token` | regex | `PYPI_TOKEN` | |
| 15 | `sendgrid.api_key` | regex | `SENDGRID_KEY` | |
| 16 | `twilio.api_key_sid` | regex | `TWILIO_KEY` | |
| 17 | `square.oauth` | regex | `SQUARE_TOKEN` | |
| 18 | `newrelic.api_key` | regex | `NEW_RELIC_KEY` | |
| 19 | `aws.secret_assignment` | regex + replace | `AWS_SECRET` | **new pattern, D3** |
| 20 | `generic.secret_assignment` | regex + replace | `SECRET` | **whole-value redaction, D8** |
| 21 | `aws.secret_proximity` | regex + replace, **strictOnly** | `AWS_SECRET` | D3 hardening |
| 22 | `pii.us_ssn` | regex | `SSN` | |
| 23 | `pii.credit_card` | regex + replace | `CREDIT_CARD` | Luhn |
| 24 | `pii.us_routing` | regex + replace | `ROUTING_NUMBER` | keyword within 50 chars |
| 25 | `pii.bulk_email` | threshold | `EMAIL_LIST` | last; counts across the whole input |

**Boundary hazard (review B1):** a placeholder inserted by one pattern creates a `\b` word boundary for a pattern that runs *earlier*. Repro: `token=<long>SK<32 hex>` gains a Twilio match on pass 2, and an email directly followed by `4111111111111111` gains a card match on pass 2. The fix is structural, not per-pattern: **every boundary-sensitive pattern (Twilio, SSN, card, routing) uses explicit lookarounds that also reject `]`**, i.e. `(?<![\w\]])` … `(?![\w\[])`, instead of bare `\b`. Task 3's pairwise idempotency test is the proof that this works.

### D6. Luhn helper

The Luhn helper goes in `src/patterns/_luhn.ts`, with the source-of-truth header (verified to pass the Hard Rule 2 scan).

### D7. Push cadence

Follow CLAUDE.md §11: commit, `pnpm verify`, push, for every task.

### D8. Founder-approved regex changes (2026-11-15)

These change behavior relative to the shipped extension, so they land in the spec first (Task 1):

| Pattern | Old | New | Why |
|---|---|---|---|
| JWT | `eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+` | `(?<![A-Za-z0-9_-])eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+` | 1,170 ms → 0.4 ms on a 50 KB `eyJ` run (measured); real JWTs still match |
| Generic secret | value `{20,256}` | value `{20,}`, whole run redacted | no tail leak; measured 1.2 ms on a 50 KB single value |
| AWS secret assignment | *(none)* | see D3 | canonical `AWS_SECRET_ACCESS_KEY=` survived default mode |

**Approved 2026-11-15: bulk-email lookahead.** Append `(?![:\w])` to the email regex so `git@github.com:org/repo.git` isn't counted as an email (review S1). It's measured: SSH remotes are excluded, `bob@x.com, …` still matches, and 50 KB of `a@a.a.a…` takes 22 ms.

### D9. Core is ungated by design

The extension only redacts after score ≥ 5 plus consent. Core redacts every match, and the proxy needs exactly that. Consumers apply their own gating. This is documented in `sanitize.ts` and the core README, and the extra negatives in Task 4+ (SSH remotes, placeholder-password DB URLs counted as emails) keep ungated behavior conservative.

**Open item, not blocking:** design doc §6.6 lists "JWT-shaped payloads with public claims" as a benign false-positive guard, which conflicts with redacting every JWT. "Public claims" can't be decided deterministically without decoding. This plan keeps extension parity (redact all JWTs) and records the conflict in the spec for a later decision.

## 4. Spec-first edits (Task 1, docs only)

`docs/specs/detection_patterns.md`:
- **Format Contract:** add two required fields, `Name:` (the core `name`, e.g. `jwt.generic`) and `Placeholder:` (the `PLACEHOLDERS` key). Fill them for every entry.
- **JWT:** new regex (D8), the DoS rationale, and an adversarial negative (50 KB `eyJ` run). Note the §6.6 public-claims conflict (D9).
- **Generic secret:** whole-value redaction (D8); negative: 19-char value.
- **AWS:** add the `aws.secret_assignment` entry (D3). Mark the proximity heuristic "**Redaction:** strict mode only," with the hardened anchor, boundaries, and §6.3 gate.
- **Bulk email:** bounded quantifiers `{1,64}@{1,253}\.{2,63}`, comma/semicolon run collapsing, the approved `(?![:\w])` lookahead, and an SSH-remote negative.
- **Twilio / SSN / card / routing:** placeholder-safe lookarounds (D5).
- **CSV:** "**Redaction:** none (scoring signal)."

Design doc §6.4: add the 10 placeholders from D2.

Commit: `detection_patterns.md: align spec with shipped behavior and fix review-found defects`.

## 5. Tasks

Every task: failing test → implement → register → test passes → `pnpm verify` → commit → push.

### Task 2 — Placeholders
- Add the D2 constants.
- `placeholders.test.ts`: assert the full required set (update the "§6.4" test at line 15), and that all values are unique.

### Task 3 — Pattern union, dispatch, and the idempotency harness
- D1 types in `patterns/index.ts`; dispatch in `sanitize.ts`; `kind: 'regex'` on `stripe.ts`.
- **Fix `determinism.test.ts:76-81`:** narrow on `kind === 'regex'` before reading `matcher.lastIndex`. Without this, Task 5 crashes at runtime, and typecheck won't catch it because tests are excluded in `tsconfig.json:21`.
- **Replace the "guaranteed by construction" idempotency claim** in `sanitize.ts`'s doc comment with "a tested property," and point to the harness.
- **New `idempotency.test.ts`:** a table of one positive per category. For every ordered pair (a, b), with separators `''`, `' '`, `'\n'`, `','`, assert `sanitize(sanitize(x)) === sanitize(x)` in default and strict mode. It grows automatically as categories register.
- **Hard Rule scan addition:** the D1 regex-state rule.
- `sanitize.test.ts`: strict-only skipped and run, threshold kind runs, order honored across kinds.

### Tasks 4–27 — One pattern each, in D5 order
For D5 rows 1–5 and 7–25 (24 patterns):
1. `src/patterns/<file>.ts`: header plus a Category / Pattern / Provenance / FP-risk block copied from the spec.
2. `src/patterns/<file>.test.ts`: spec positives, every spec `Negative:`, the guards below, placeholder identity, and `name` equal to the spec's `Name:`.
3. Register at the D5 position. Add one example to the determinism 50-case corpus and the idempotency table.

| Pattern | Required guard tests |
|---|---|
| PEM | `BEGIN CERTIFICATE` untouched; BEGIN without END untouched; two blocks each redacted |
| DB URI | `:pass@`, `:<password>@`, `:${DB_PASSWORD}@`, `:xxx@`, a 5-char password, a no-creds URL all untouched |
| OpenAI legacy | no match inside `sk-ant-`, `sk-proj-`, `sk-or-`, `sk_live_`, `sk_test_` |
| JWT | 50 KB `eyJ` run < 5 ms; real 3-segment token redacted |
| Twilio | lowercase hex untouched; `]SK<32hex>` after a placeholder untouched |
| AWS assignment | 39- and 41-char values untouched; quotes and key name preserved |
| Generic secret | `api_key="sk-ant-…"` → `ANTHROPIC_KEY`, not `SECRET`; 300-char value fully redacted (no tail); 19-char untouched |
| AWS proximity (strict) | default untouched; strict redacts only a §6.3-gated 40-char token near a non-placeholder anchor; sha256 and long path untouched |
| SSN | `555-1234`, `(512) 555-0100` untouched |
| Card | Luhn-fail untouched; `4111111111111111` redacted; adjacent to a placeholder: idempotent |
| Routing | no keyword within 50 chars → untouched |
| Bulk email | 4 untouched; 5 redacted; mixed `,`/`;` run collapses to one; 5 SSH remotes untouched; 10 KB with no `@` fast |

**Cross-category false-positive guards (design doc §6.6)** go in `fp-guards.test.ts`, created at Task 4 and extended per pattern:
- UUIDs (v1, v4, v7)
- 40-char git SHAs and sha256 digests
- lorem ipsum with numbers
- the vendors' published test keys (Stripe `sk_test_`/`pk_test_`, AWS `AKIAIOSFODNN7EXAMPLE` docs pair, GitHub docs examples)
- PNG-header base64

The AWS docs pair is a **documented example**. Decide per the spec whether it redacts. Parity says it does; record that choice in the spec.

**Test-key hygiene (review N3):** reuse the extension's existing fixture strings or obviously fake bodies (`EXAMPLE`, repeated `a`), so GitHub push protection doesn't block D7 pushes. If a push is blocked, stop and report. Never bypass it.

**Comment hygiene (review N2):** pattern headers must not contain `window.` or `document.`, which the Hard Rule 3 scan reads even in comments. Write "50-char span" instead of "window."

### Task 28 — Labeled corpus against core (no copies)
- `corpus.test.ts` reads `../../extension/src/heuristics/__fixtures__/{safe,sensitive,ambiguous}/*.txt` with `node:fs`. That's allowed in tests (`package-invariants.test.ts:4-6`) and needs no `vite/client` types, so there are no duplicated files to drift (review S6, N1). Test-time only; no runtime dependency on the extension.
- **safe/ and ambiguous/:** `sanitize(x) === x` in default mode.
- **sensitive/:** `sanitize(x) !== x`, and each fixture's known secret substrings are absent. That includes `real-aws-creds.txt`'s secret value, fixed by D3.
- Every fixture: `sanitize(sanitize(x)) === sanitize(x)` in both modes.

### Task 29 — Performance at full registry
`performance.test.ts`, every case < 50 ms:
- 50 KB containing one of every category
- 50 KB of `eyJ` runs
- 50 KB of `a@a.a.a…`
- 50 KB of `secret=` + 19-char values
- a 50 KB single generic-secret value
- long alphanumeric runs
- many 9-digit numbers
- strict mode on the mixed input

`sanitize.bench.ts`: add the mixed and adversarial inputs. Report against the design doc §6.5 target of ≤ 30 ms. If any test case misses 50 ms: stop and report; never loosen the budget.

### Task 30 — Docs and final verification
- Core README: registered patterns (24 default + 1 strict, covering 22 categories, since OpenAI and AWS-secret have two patterns each); the `strict` option; ungated-by-design (D9).
- Root README status line, worded the same way (review N4).
- Run `pnpm verify && pnpm build && pnpm bench`; paste the results into the review handoff.

## 6. Stop conditions

Halt and ask before:
- changing any file under `packages/extension/`
- adding a runtime dependency to `hometown-core`
- any regex or pattern change beyond D3/D8
- relaxing a performance budget or corpus gate
- bypassing GitHub push protection or any hook

Plus every CLAUDE.md §10 stop condition.

## 7. Acceptance criteria

- [ ] Spec: `Name:` and `Placeholder:` on every entry; D3/D8 changes in; no drift from implementation (Task 1)
- [ ] Design doc §6.4 lists every placeholder; values unique (Task 2)
- [ ] Pattern union, dispatch, determinism-test fix, regex-state scan, pairwise idempotency harness (Task 3)
- [ ] 24 new pattern files with header, tests, and D5 position; cross-category FP guards (Tasks 4–27)
- [ ] Corpus: 20/20 safe+ambiguous unchanged; 12/12 sensitive redacted with no secret surviving; idempotent (Task 28)
- [ ] All adversarial 50 KB inputs < 50 ms; bench reported against 30 ms (Task 29)
- [ ] `pnpm verify` green and pushed after every commit; extension's 135 unit + 22 e2e unchanged and passing
- [ ] 30 commits on `origin/main`

## 8. Out of scope (queued)

- ~~Extension hotfix~~ DONE in `485a4ce`: JWT lookbehind, whole-value generic secret, AWS secret assignment (detection weight 5 plus redaction), and 13 regression tests. The bulk-email lookahead was not applied to the extension, because extension redaction is score- and consent-gated. Step 2 brings it over.
- **Step 2:** switch the extension to core, delete its duplicate regexes, decide the D2 placeholder UX, and resolve its Hard Rule 2 violation.
- A `detect()`/`score()` API in core (D4).
- The JWT public-claims decision (D9).
- HomeTown Proxy.
- New vendor patterns (Azure, GCP service-account JSON, Hugging Face `hf_`): spec entry first.

## 9. Review log (Rev 1 → Rev 2)

| ID | Finding | Resolution |
|---|---|---|
| B1 | Idempotency breaks: AWS anchor matches its own placeholder; placeholder `\b` boundaries re-trigger Twilio/SSN/card | D3 anchor, D5 lookarounds, Task 3 pairwise harness, Task 28 corpus idempotency |
| B2 | JWT regex quadratic (1,171 ms / 50 KB) | D8 lookbehind (0.4 ms measured); Task 29 adversarial inputs |
| B3 | `AWS_SECRET_ACCESS_KEY=` survives default; strict truncates sha256/paths | D3 new assignment pattern + hardened strict |
| B4 | `determinism.test.ts:76-81` throws on non-regex patterns | Task 3 fix |
| B5 | Pattern count off by one | Recounted: 24 new files |
| S1 | Core ungated; SSH remotes become an email list | D9 + proposed D8 email lookahead + negatives |
| S2 | Generic secret tail leak | D8 whole-value redaction |
| S3 | D1 rejection rationale wrong | D1 reworked: regex + `replace`; `apply` only for bulk email |
| S4 | Regex state inside callbacks unchecked | D1 regex-state rule + invariant scan |
| S5 | Missing §6.4 update, §6.6 FP guards, spec `Name:` field | Tasks 1, 2, 4+ |
| S6 | Fixture copies would drift | Task 28 reads in place |
| N1–N4 | `vite/client` types; comment trips Hard Rule 3 scan; push protection; README wording | Task 28 `node:fs`; comment hygiene; test-key hygiene; Task 30 wording |
