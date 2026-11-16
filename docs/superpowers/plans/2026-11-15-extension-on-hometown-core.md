# Extension on `hometown-core` (Step 2) — Implementation Plan

> **Status:** COMPLETE 2026-11-15 (REV 2, approved). The founder approved step 2, **specific placeholders** (E1), the +4.6 KB bundle (E2), and both review decisions (E6, E7). Task 1 shipped as `4fbfcc3`.
> **Predecessor:** [hometown-core pattern port](./2026-11-15-hometown-core-pattern-port.md), complete at `989661b`.
> **Scope:** the extension's **redaction** moves to `hometown-core`, and the duplicate redaction code is deleted. **Detection/scoring stays in the extension** (see E3); moving it is step 3 and needs its own design doc.

---

## 1. Goal

When the user clicks **"Remove sensitive data & paste"**, the extension calls `sanitize()` from `@hometown-security/hometown-core`. `packages/extension/src/heuristics/sanitize.ts` is deleted. The extension's detection regexes adopt every spec rule currently marked **Core:**, so what triggers the modal and what gets removed come from the same spec text. `pnpm verify` stays green after every commit, and every commit is pushed (CLAUDE.md §11).

## 2. Current state (verified 2026-11-15)

- `content.ts:76` is the only runtime caller: `choice === 'sanitize' ? sanitize(text) : text`, importing `./heuristics/sanitize`.
- `heuristics/sanitize.ts` duplicates the regexes in `patterns.ts` and emits 3 generic placeholders.
- Tests that pin the old placeholders:
  - `heuristics/sanitize.test.ts` (S1–S10, 19 references)
  - `heuristics/hotfix-2026-11-15.test.ts`
  - e2e `clipboard-sanitizer.spec.ts:76` and `real-paste.spec.ts:91` (`[REDACTED_API_KEY]`)
- Docs that pin them: `docs/specs/{hometown_clipboard,heuristics,testing_sanitization}.md`, plus core design doc §6.4 (historical list, already updated).
- Spec entries with **Core:** notes: 8 (placeholder-safe boundaries, JWT `]` lookbehind, Twilio/SSN/card/routing lookarounds, email `(?![:\w])`, AWS proximity hardening).
- The CI workflow runs `pnpm verify` on a fresh clone. Nothing builds `hometown-core/dist` first.

## 3. Decisions

### E1. Specific placeholders  *(founder decision, 2026-11-15)*

Users and the AI see `[REDACTED_ANTHROPIC_KEY]`, `[REDACTED_DB_URI]`, `[REDACTED_SSN]` and so on, exactly as core emits them. There's no mapping layer in the extension. One label set serves both extension and proxy.

### E2. Wiring: workspace dependency + source export condition  *(prototyped)*

- `packages/extension/package.json`: `"dependencies": { "@hometown-security/hometown-core": "workspace:*" }`.
- `packages/hometown-core/package.json` `exports["."]` gains a first condition, `"hometown-source": "./src/index.ts"`. The `types`/`import` conditions on `dist/` stay for future external consumers.
- Extension `tsconfig.json`: `"customConditions": ["hometown-source"]`. `vite.config.ts`: `resolve.conditions: ['hometown-source']`, plus the same for the vitest/SSR resolver if tests need it (check in Task 1).
- **Why:** CI runs `pnpm verify` on a fresh clone with no `dist/`. Resolving to source means the extension typechecks, tests and bundles core with no build-order coupling.
- **Prototype:** with `hometown-core/dist` deleted, extension typecheck was clean, `vite build` succeeded, and the bundle contained core's placeholders. Reverted afterwards.
- **Bundle impact (CLAUDE.md §7, flagged for founder approval):** the content script grows from **13.6 KB to 18.2 KB** (+4.6 KB, 5.9 KB gzip). Core has zero runtime dependencies; the size is core's own code. Measured in the prototype, while the old `sanitize.ts` was still in the tree (tree-shaken out once `content.ts` stopped importing it).

### E3. Detection stays in the extension for now; its regexes adopt the Core rules

Moving scoring into core needs a `detect()` API: categories, counts, and the extension's weights. That's a new public surface, which the core design doc limits to `sanitize` + `PLACEHOLDERS`, so it gets a design doc (step 3).

For now, to keep "what triggers the modal" and "what gets removed" consistent, the extension's `patterns.ts` and `preview.ts` adopt the spec's **Core:** rules where they apply to detection:

| Rule | Extension change |
|---|---|
| JWT lookbehind rejects `]` | `patterns.ts`, `preview.ts` |
| Twilio / SSN / card / routing placeholder-safe lookarounds | `patterns.ts`, `preview.ts` (Twilio, SSN, card) |
| Email `(?![:\w])` (SSH remotes don't count) | `patterns.ts` |
| AWS proximity hardening | **Not adopted for detection.** The extension keeps the loose proximity heuristic as a weight-3 *scoring* signal (unchanged). Redaction of it stays strict-only in core. The spec says so explicitly. |

The **Core:** qualifiers then become plain spec text, except the AWS proximity note, which is reworded to "detection: loose heuristic (+3); redaction: strict mode only."

Hard Rule 2 ("no pattern definitions outside `hometown-core/src/patterns/`") remains violated by the extension's **detection** regexes until step 3. Recorded in §8.

### E4. Default mode in the consent path

`content.ts` calls `sanitize(text)` with default options, the same coverage the extension redacts today. Strict mode (which only adds the AWS proximity heuristic) is not enabled: the modal is consent to remove *detected* data, and the loose heuristic would over-redact base64 and hashes near the word "aws."

### E5. Integration guard: if the modal fires, removal must change something

New extension test `consent-parity.test.ts`: for every input that crosses the modal threshold (`score() >= 5`), `sanitize(text) !== text`. Inputs: every sensitive fixture, every hotfix positive, and a combination table of each weight-5 category. This catches drift between the extension's detection regexes and core's redaction. A failure means the user clicks "Remove" and nothing is removed.

### E6. AWS proximity heuristic counts once  *(founder decision, review finding 1)*

`score.ts` multiplies count by weight, so two 40-char runs near "aws" (base64, sha256 digests, long paths) scored 3+3 = 6. That crossed the modal threshold with no secret present, and "Remove" then removed nothing. This was live at HEAD. Fix: the `aws-secret` scan returns at most 1, so it adds +3 once per paste. On its own it can no longer open the modal. Real AWS credentials still trigger through `aws-access-key` and `aws-secret-assignment` (weight 5 each). Spec first; ships as an extension hotfix before Task 2.

### E7. Narrow the SSH-remote email exception  *(founder decision, review finding 3)*

The approved `(?![:\w])` lookahead also dropped any email followed by `:`. A `user@example.com:Hunter2pass` credential list fell from score 5 to 2, and YAML `a@b.com: admin` lines stopped counting. New lookahead: `(?!\w|:[\w.~-]*\/)`. An email followed by `:` is excluded only when a `/`-containing path follows, which is the SSH-remote shape `git@host:org/repo`. The `\w` part still stops TLD backtracking into a longer word. Known limit: `user@x.com:pa/ss` (a password containing `/`) is excluded. Spec first, then core, before the extension adopts it in Task 3.

### E5 (revised per review finding 2). Per-pattern parity, not "something changed"

`sanitize(text) !== text` is nearly tautological: every sensitive fixture has some weight-5 hit. The revised invariant: **for every extension detection pattern with `scan(text) > 0`, `scan(sanitize(text)) === 0`.** Two exemptions:
- `csv-structure`: a scoring-only signal with nothing to redact.
- `aws-secret`: the loose heuristic; redaction is strict-only (E4).

Inputs: the 32 fixtures, every hotfix positive, and sub-threshold combinations (JWT + generic, generic ×3, JWT + CSV). The exempt cases go in an explicit known-gap table in the same test.

### Placeholders in tests (review finding 4)

Unit tests (S1–S10, hotfix, parity) import `PLACEHOLDERS` from core; core forbids hard-coding them. The Playwright specs keep string literals. Playwright doesn't use the `hometown-source` condition, so importing core there would resolve to `dist/`, which CI doesn't build.

## 4. Tasks

Every task: change → `pnpm verify` → commit → push.

### Task 1 — Wire the dependency (no behavior change)
- Apply E2. `pnpm install`.
- Add `src/core-wiring.test.ts`: imports `sanitize` from `@hometown-security/hometown-core`, and asserts a Stripe live key becomes `[REDACTED_STRIPE_KEY]`. This proves resolution under vitest. If the default resolver doesn't honor the condition, set `ssr.resolve.conditions`/`test.server.deps`, and document which one was needed.
- Verify passes with `hometown-core/dist` deleted (mimics CI), then restore it.
- Commit: `extension: depend on hometown-core via source export condition`.

### Task 2 — Placeholder docs
- `hometown_clipboard.md`, `heuristics.md`, `testing_sanitization.md`: replace the three generic placeholders with the specific ones. Update S1–S10 expected outputs.
- (The `detection_patterns.md` **Core:** edits move into Task 3's commit, so the spec never claims the extension does something it doesn't yet. Review nit.)
- Commit: `docs: extension redaction moves to hometown-core; specific placeholders`.

### Task 3 — Align extension detection regexes (E3)
- In the same commit, spec first: drop the **Core:** qualifiers per E3 and reword the AWS proximity note.
- `patterns.ts` and `preview.ts`: apply the E3 table, using the E7 email lookahead.
- Credential-list and YAML email lines count (E7); SSH remotes don't.
- Tests first: `]`-adjacent negatives for JWT/Twilio/SSN/card/routing; 5 SSH remotes score 0 for bulk email; existing positives still score.
- The labeled corpus gates in `fp-corpus.test.ts` must hold (SAFE FP ≤ 2%, SENSITIVE recall ≥ 95%, AMBIGUOUS escalation 0).
- Commit: `extension: detection regexes adopt the spec's placeholder-safe rules`.

### Task 4 — Switch redaction to core (atomic)
- `content.ts`: `import { sanitize } from '@hometown-security/hometown-core'`.
- Delete `heuristics/sanitize.ts`. `patterns.ts` keeps `DB_PASSWORD_PLACEHOLDER` and `AWS_SECRET_ASSIGNMENT` (detection still uses them); un-export them if nothing else imports them.
- `heuristics/sanitize.test.ts`: keep S1–S10 as **extension-level contract tests** against core's `sanitize`, with expected outputs updated to the specific placeholders. The hotfix test file gets the same treatment.
- e2e: `[REDACTED_API_KEY]` → `[REDACTED_ANTHROPIC_KEY]` in both specs.
- Add `consent-parity.test.ts` (E5, revised).
- Fix stale comments that reference `sanitize.ts` (`patterns.ts`, `luhn.ts`).
- S1–S10 shrink to a few extension-level contract cases. Core owns the full suite.
- Report the bundle size in the commit message.
- Commit: `extension: redact via hometown-core; delete duplicate sanitizer`.

### Task 5 — Docs and final verification
- `packages/extension/README.md`: redaction comes from core; list the placeholder set.
- Root `README.md` status: migration ✅.
- Mark this plan's acceptance criteria.
- Run `pnpm verify && pnpm build`; record test counts and bundle sizes.
- Commit: `docs: extension now redacts via hometown-core`.

## 5. Stop conditions

Halt and ask before:
- any change to extension **permissions**, the manifest, or the content-script host lists (CLAUDE.md §10)
- changing detection **weights** or the modal threshold
- any regex change beyond the E3 table
- an `fp-corpus` gate regression
- adding any dependency other than the workspace `hometown-core`
- touching `tests/e2e/demo.mjs` (founder's uncommitted file)

## 6. Acceptance criteria

- [x] Extension resolves core from source; verify passes with no `hometown-core/dist` (`4fbfcc3`)
- [x] No **Core:** qualifiers left; clipboard/heuristics/sanitization specs show specific placeholders (`edbca59`, `7454639`)
- [x] Extension detection uses the E3 rules; FP-corpus gates hold: SAFE FP 0%, SENSITIVE recall 100%, AMBIGUOUS 0% (`7454639`)
- [x] `heuristics/sanitize.ts` deleted; `content.ts` imports core; e2e asserts `[REDACTED_ANTHROPIC_KEY]`; consent-parity test passes (`9468c0e`)
- [x] Bundle growth reported: content script 13.6 → 18.3 KB (+4.8 KB)
- [x] `pnpm verify` green and pushed after every commit. E6/E7 shipped as `85d15bf` / `723d733`

## 7. Risks

- **Users see different labels.** That's intended (E1). Existing users' muscle memory for `[REDACTED_API_KEY]` changes; there's no stored data to migrate (placeholders are never persisted, CLAUDE.md §5).
- **Vitest condition resolution** may differ from Vite's build resolver. Task 1 proves it explicitly.
- **Slightly different redaction coverage:**
  - Core redacts `AWS_SECRET_ACCESS_KEY` values (the extension already does since `485a4ce`).
  - Core redacts SendGrid/Twilio/etc. with specific labels. Same coverage.
  - Core does **not** collapse an SSN or card into `[REDACTED_FINANCIAL_DATA]`; it emits `SSN`/`CREDIT_CARD`/`ROUTING_NUMBER`.
  - The parity test (E5) and the updated S1–S10 make every difference explicit.

- **Bracket adjacency (review nit):** `4111111111111111[1]`, `id[0]123-45-6789` and `123-45-6789[note]` no longer score or redact, because of the placeholder-safe lookarounds. This is rare and accepted.
- **`tests/e2e/demo.mjs`** (founder's uncommitted file) still says `[REDACTED_API_KEY]`. It goes stale, and per the stop conditions it isn't touched.
- **The preview is null** for bulk-email, routing, generic-secret and AWS-assignment modals. This predates the plan.

## 8. Out of scope (queued)

- **Step 3:** a `detect()` API in core (categories + counts), with the extension's weights and threshold layered on top, then delete `patterns.ts`/`preview.ts` regexes. That fully resolves the extension's Hard Rule 2 violation. Needs a design doc (public-surface change).
- HomeTown Proxy (consumes the same `sanitize`).
- The JWT "public claims" open item.
- Optional: add `pnpm build` to CI so core's `dist/` entry is exercised (nothing in `pnpm verify` consumes it).
