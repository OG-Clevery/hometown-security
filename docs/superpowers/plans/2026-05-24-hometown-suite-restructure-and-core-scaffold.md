# HomeTown Suite Restructure & `hometown-core` Scaffold — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restructure the monorepo as the HomeTown Security Suite (extension + future proxy), rename "Clipboard Sanitizer" → "HomeTown Clipboard" across the codebase, and scaffold `packages/hometown-core` with one vertical-slice detection (Stripe live keys, chosen for its `sk_test_` non-redaction path) plus mechanical enforcement of the design doc's hard rules.

**Architecture:** New `packages/hometown-core` is a pure-TS library compiled with `tsc` (no bundler), runtime-agnostic (no Node-only or browser-only APIs), consumed by `packages/extension` today and `packages/proxy` later. Detection patterns are sourced from `docs/specs/detection_patterns.md` and reimplemented in `src/patterns/*.ts` files that each carry a fixed source-of-truth header comment. A `package-invariants.test.ts` enforces Hard Rule 1 (no bundler deps) and Hard Rule 2 (header comment present) so violations fail CI rather than slip through review.

**Tech Stack:** pnpm 9 workspace, TypeScript 5.x strict, ESM only, vitest, ESLint (existing config). New package adds `tsc` build and vitest test runner; no new tools at the monorepo level.

**Scope:**
- ✅ Rename across docs + extension code (11 files + 1 file rename + CLAUDE.md)
- ✅ CLAUDE.md edits per design doc §5
- ✅ `packages/hometown-core` scaffold: package.json, tsconfig, public API surface
- ✅ `placeholders.ts` with all canonical `[REDACTED_*]` constants
- ✅ Vertical-slice detection: **Stripe live keys** (`sk_live_[a-zA-Z0-9]{24,}`) wired end-to-end through `sanitize()`. Chosen over AWS because the Stripe `sk_test_` zero-weight exclusion exercises the "must NOT redact" path — proves the architecture handles the nuance that AWS-only wouldn't.
- ✅ `sanitize()` execution-order + conflict-handling contract specified and tested (sequential application; idempotency; placeholder passthrough)
- ✅ Hard-rule enforcement tests: bundler-deps check (Rule 1) + source-of-truth header check (Rule 2) + **runtime-agnostic import/global check (Rule 3)**
- ✅ Strengthened determinism tests: 1000-call same-output + cross-input interleave + frozen-registry + idempotency + 50-case corpus
- ✅ Performance (50KB <50ms) assertion test
- ❌ Out of scope: implementing the remaining detection categories from `detection_patterns.md` (each gets its own follow-up plan)
- ❌ Out of scope: migrating the extension to consume `hometown-core` (the extension keeps its current redaction code untouched in this plan; consumption is a future plan)
- ❌ Out of scope: the proxy package or any of its dependencies

**Git Workflow (per CLAUDE.md §11):** Commit directly to `main`, push to `origin/main` immediately after each commit, no force-pushes, no `--no-verify`. Each task ends with a commit + push. `pnpm verify` must pass before every push.

---

## File Structure (after this plan completes)

```
packages/hometown-core/
  package.json                         # @hometown-security/hometown-core
  tsconfig.json                        # tsc-only build, declaration: true
  vitest.config.ts                     # node env, src/**/*.test.ts
  README.md                            # brief: what + the hard-rule pointer to the design doc
  src/
    index.ts                           # public exports only: sanitize, PLACEHOLDERS
    sanitize.ts                        # orchestration: iterates registered patterns
    sanitize.test.ts                   # integration test using the Stripe vertical slice
    placeholders.ts                    # frozen PLACEHOLDERS const object
    placeholders.test.ts               # shape + format assertions
    determinism.test.ts                # 1000-call same-input-same-output
    performance.test.ts                # 50KB input <50ms
    package-invariants.test.ts         # Hard Rule 1 + 2 enforcement
    patterns/
      index.ts                         # central registry: array of {name, matcher, placeholder}
      stripe.ts                        # Stripe live-key pattern (source-of-truth header)
      stripe.test.ts                   # true-positive + sk_test_ non-redaction + UUID negative
```

Renamed:
```
docs/specs/clipboard_sanitizer.md  →  docs/specs/hometown_clipboard.md
```

Modified (textual rename + CLAUDE.md edits):
```
CLAUDE.md
README.md
pnpm-workspace.yaml
docs/specs/data_models.md
docs/specs/ux_philosophy.md
docs/specs/mvp_features.md
packages/extension/README.md
packages/extension/src/content.ts
packages/extension/src/content-modal.ts
packages/extension/src/heuristics/preview.ts
packages/extension/tests/e2e/specs/real-paste.spec.ts
packages/extension/tests/e2e/fixtures/extension-fixture.ts
```

---

## Conventions used throughout this plan

- **Tests live colocated with source** as `*.test.ts` (matches `packages/extension`'s `vitest.config.ts` `include: ['src/**/*.test.ts']`).
- **Commit style:** imperative, brief context, explain *why*. Mirror existing repo style (e.g., `User Watched Domains: per-host opt-in for the Clipboard Sanitizer`).
- **Every commit:** `git push origin main` immediately after `git commit`. Per CLAUDE.md §11 and the memory note about parallel sessions, run `git fetch origin` first if any wall-clock time has passed since the last fetch — if `origin/main` has moved, **stop and surface to the founder** rather than rebasing unilaterally.
- **Every commit:** `pnpm verify` must pass before pushing. If it fails, fix the underlying cause — do NOT use `--no-verify`.
- **Textual renames** (`Clipboard Sanitizer` → `HomeTown Clipboard`) are NOT blind `replace_all`. Read each file first; preserve any historical narrative (e.g., a "previously called Clipboard Sieve" changelog line). Apply per-occurrence judgment.

---

## Task 1: Apply CLAUDE.md restructure edits

This is governance-only — no code runs. The goal: reframe CLAUDE.md to acknowledge two product lines under the HomeTown Security Suite and split the runtime constraints into three explicit subsections (extension / core / proxy).

**Files:**
- Modify: `CLAUDE.md`

**Reference:** `docs/superpowers/specs/2026-05-24-hometown-suite-restructure-and-core-design.md` §5 table.

- [ ] **Step 1: Read the current CLAUDE.md in full**

Run: `cat CLAUDE.md`

You need the whole file in context before editing — the §3 split in particular requires understanding the current single-block constraints to fan them out into three subsections without dropping any.

- [ ] **Step 2: Update §1 Project Philosophy & Core Stack**

Replace the existing §1 with the following content (keeps Vanguard codename, adds Suite framing):

```markdown
## 1. Project Philosophy & Core Stack
- **Suite:** HomeTown Security Suite — a zero-cloud, edge-first, zero-surveillance security layer with two product lines:
  - **HomeTown Clipboard** — Chrome MV3 extension for clipboard sanitization on AI-domain pastes (previously codenamed "Clipboard Sanitizer")
  - **HomeTown Proxy** — Node.js localhost proxy for sanitizing AI-agent traffic (CLI; not yet implemented, see `docs/superpowers/specs/2026-05-24-hometown-suite-restructure-and-core-design.md`)
- **Internal engine codename:** Vanguard (engine codename only — never user-facing)
- **Tech Stack:** pnpm monorepo, Chrome MV3 Extension (TypeScript + Vite), Node.js CLI proxy (TypeScript, planned), Rust daemon (Phase 3+ only), shared TypeScript redaction library (`packages/hometown-core`)
- **Privacy Contract:** No telemetry, no product-initiated outbound network calls, no remote inference — 100% local execution. (The proxy forwards user-initiated requests to a user-configured upstream; that is user-routed traffic, not telemetry.)
```

- [ ] **Step 3: Split §3 Architecture & Runtime Constraints into three subsections**

Replace the existing §3 with:

```markdown
## 3. Architecture & Runtime Constraints

### 3a. Extension constraints (`packages/extension`, HomeTown Clipboard)
- Phases 1–2: browser-only (Web APIs, Web Crypto, `chrome.storage.local`)
- No Native Messaging until Phase 3
- Event-driven only — no polling, no persistent loops
- Clipboard analysis must complete within one animation frame
- No broad DOM monitoring (MutationObserver only if tightly scoped + temporary)
- No remote code execution (no `eval`, no `Function()`, no CDN runtime deps)

### 3b. Core library constraints (`packages/hometown-core`)
- Pure TypeScript, ESM only, strict mode
- **Runtime-agnostic:** no `fs`, no `process`, no `Buffer`, no `setImmediate`, no Node-only globals; no `window`, no `document`, no `chrome.*`, no browser-only globals
- No I/O, no logging, no timing instrumentation, no environment-detection branching
- Pure deterministic functions only
- Built with `tsc` only — no bundler at the library level (see hard rules in the design doc)
- All detection patterns sourced from `docs/specs/detection_patterns.md`

### 3c. Proxy constraints (`packages/proxy`, HomeTown Proxy — planned)
- Node.js ≥ 20, TypeScript strict, ESM only
- Listener bound to **loopback only** (never `0.0.0.0`, never external interface)
- Forwards to user-configured upstream URL — user-routed, not telemetry
- Stream passthrough; no full-body buffering
- Per-request sanitization budget < 10 ms; on timeout/error/memory pressure, **fail open** and emit a `[CRITICAL WARNING: SANITIZER BYPASSED]` line to stderr
- Local-only JSON-lines logging; never logs raw secrets or full payloads
```

- [ ] **Step 4: Add proxy logging clause to §5 Privacy & Data Constraints**

After the existing bullets in §5, append:

```markdown
- HomeTown Proxy logs are local-only JSON-lines (`./hometown-sanitizer.log`); never raw payloads, never secrets
```

- [ ] **Step 5: Add `hometown-core` clause to §7 Dependency Governance**

After the existing bullets in §7, append:

```markdown
- `packages/hometown-core` must have zero or near-zero runtime dependencies and must NOT include any bundler in its `dependencies` or `devDependencies` (enforced by `package-invariants.test.ts`)
```

- [ ] **Step 6: Refine §10 STOP CONDITION #1**

Replace the existing condition #1 ("Modifying system networking…") with:

```markdown
1. Modifying **system-level** networking (proxy daemons, firewall rules, routing tables, `pfctl`, `netsh`, OS-level VPN configuration). Opening a localhost loopback listener for the HomeTown Proxy is **permitted** and does NOT trip this stop — it does not modify system networking.
```

- [ ] **Step 7: Verify and commit**

```bash
pnpm verify
```

Expected: PASS (no code changed; this is a docs-only edit; typecheck/lint/test should be unaffected).

```bash
git fetch origin
# If origin/main has moved since you started, STOP and surface to founder.
git add CLAUDE.md
git commit -m "$(cat <<'EOF'
CLAUDE.md: reframe under HomeTown Security Suite, split runtime constraints

Acknowledges two product lines (HomeTown Clipboard + HomeTown Proxy)
sharing packages/hometown-core. Splits §3 into per-runtime subsections
so the proxy's allowed surfaces (localhost listener, streaming forward)
don't accidentally inherit MV3 constraints, and the core's
runtime-agnostic constraint is explicit. Refines STOP #1 to clarify
that a loopback listener is not "modifying system networking."

Design doc: docs/superpowers/specs/2026-05-24-hometown-suite-restructure-and-core-design.md
EOF
)"
git push origin main
```

---

## Task 2: Rename spec file + propagate references across the docs corpus

**Files:**
- Rename: `docs/specs/clipboard_sanitizer.md` → `docs/specs/hometown_clipboard.md`
- Modify: `docs/specs/hometown_clipboard.md` (post-rename body update)
- Modify: `docs/specs/data_models.md`
- Modify: `docs/specs/ux_philosophy.md`
- Modify: `docs/specs/mvp_features.md`
- Modify: `README.md` (repo root)

- [ ] **Step 1: Rename the spec file with git mv (preserves history)**

```bash
git mv docs/specs/clipboard_sanitizer.md docs/specs/hometown_clipboard.md
```

Verify:

```bash
git status
```

Expected: shows `renamed: docs/specs/clipboard_sanitizer.md -> docs/specs/hometown_clipboard.md`.

- [ ] **Step 2: Read the renamed spec body**

Run: `cat docs/specs/hometown_clipboard.md`

Identify every occurrence of "Clipboard Sanitizer" (the user-facing product name) versus historical/contextual mentions of "Clipboard Sieve" (the older name, which should be preserved as history if present). Plan the edits.

- [ ] **Step 3: Update the spec body**

Edit `docs/specs/hometown_clipboard.md`:
- Replace user-facing "Clipboard Sanitizer" with "HomeTown Clipboard"
- Keep any historical changelog/preamble references to "previously called Clipboard Sieve" intact (this is project history, not current naming)
- Update the document title (likely the H1) to `# HomeTown Clipboard — Specification` or equivalent

- [ ] **Step 4: Update referencing spec files**

For each of `docs/specs/data_models.md`, `docs/specs/ux_philosophy.md`, `docs/specs/mvp_features.md`:

```bash
grep -n "Clipboard Sanitizer\|clipboard_sanitizer" docs/specs/data_models.md docs/specs/ux_philosophy.md docs/specs/mvp_features.md
```

For each match: replace "Clipboard Sanitizer" → "HomeTown Clipboard" in prose; replace `clipboard_sanitizer.md` → `hometown_clipboard.md` in file-path references.

- [ ] **Step 5: Update the root README.md**

Same pattern — replace user-facing "Clipboard Sanitizer" with "HomeTown Clipboard" and update any `docs/specs/clipboard_sanitizer.md` link to `docs/specs/hometown_clipboard.md`.

- [ ] **Step 6: Confirm no stale references remain in docs**

```bash
grep -rn "Clipboard Sanitizer\|clipboard_sanitizer" docs/specs README.md
```

Expected: zero matches OR only historical/changelog matches you intentionally preserved.

- [ ] **Step 7: Verify and commit**

```bash
pnpm verify
```

Expected: PASS (docs only).

```bash
git fetch origin
git add docs/specs/hometown_clipboard.md docs/specs/data_models.md docs/specs/ux_philosophy.md docs/specs/mvp_features.md README.md
git commit -m "$(cat <<'EOF'
Rename Clipboard Sanitizer → HomeTown Clipboard across docs

Aligns user-facing naming with the HomeTown Security Suite framing
established in CLAUDE.md. Renames docs/specs/clipboard_sanitizer.md
(git mv preserves history) and updates references in data_models.md,
ux_philosophy.md, mvp_features.md, and the root README. Historical
"previously called Clipboard Sieve" notes preserved as project history.
EOF
)"
git push origin main
```

---

## Task 3: Rename "Clipboard Sanitizer" references in extension code

**Files:**
- Modify: `packages/extension/README.md`
- Modify: `packages/extension/src/content.ts`
- Modify: `packages/extension/src/content-modal.ts`
- Modify: `packages/extension/src/heuristics/preview.ts`
- Modify: `packages/extension/tests/e2e/specs/real-paste.spec.ts`
- Modify: `packages/extension/tests/e2e/fixtures/extension-fixture.ts`

These are code and test files — string literals, comments, and possibly test names will contain "Clipboard Sanitizer". The rename must not break any test names that other test runners might reference, but pure user-facing strings and comments should update.

- [ ] **Step 1: Locate every occurrence with context**

```bash
grep -n "Clipboard Sanitizer\|clipboard.sanitizer\|ClipboardSanitizer" packages/extension/README.md packages/extension/src/content.ts packages/extension/src/content-modal.ts packages/extension/src/heuristics/preview.ts packages/extension/tests/e2e/specs/real-paste.spec.ts packages/extension/tests/e2e/fixtures/extension-fixture.ts
```

Read each match's surrounding context. Decide per-occurrence:
- User-facing string (UI text, notification body, console message): rename to "HomeTown Clipboard"
- Comment describing the feature: rename to "HomeTown Clipboard"
- Test description (`describe('Clipboard Sanitizer', …)` or `it('…clipboard sanitizer…')`): rename
- Internal identifier (variable name like `clipboardSanitizer`): leave alone — that's an implementation detail; we are NOT renaming all internal identifiers in this task (a separate cleanup PR can do that if desired)

- [ ] **Step 2: Apply the edits**

Use the Edit tool per file. Be deliberate per occurrence — do NOT `replace_all` blindly because internal identifiers like `clipboardSanitizer` (camelCase) might match `clipboard.sanitizer` regex but should be left alone.

- [ ] **Step 3: Verify the extension still builds, typechecks, lints, and passes tests**

```bash
pnpm verify
```

Expected: PASS. If a test name was renamed and the e2e suite has any external reference to the old name (e.g., in a script or a screenshot golden), fix it. The test names themselves are not external contracts — they can change freely.

- [ ] **Step 4: Confirm no user-facing extension strings still say "Clipboard Sanitizer"**

```bash
grep -rn "Clipboard Sanitizer" packages/extension/src packages/extension/tests
```

Expected: zero matches. (If `clipboardSanitizer` identifier-style matches remain, that's fine — they're internal.)

- [ ] **Step 5: Commit**

```bash
git fetch origin
git add packages/extension/
git commit -m "$(cat <<'EOF'
Rename Clipboard Sanitizer → HomeTown Clipboard in extension code

User-facing strings, comments, test descriptions, and the extension
README updated. Internal identifiers (clipboardSanitizer variable
names) intentionally left alone — they're implementation detail, not
the rename's target. pnpm verify green.
EOF
)"
git push origin main
```

---

## Task 4: Add `packages/hometown-core` to the workspace + scaffold the empty package

This is structure-only: the package compiles to an empty `index.ts`, has no runtime logic yet, and `pnpm verify` must remain green with it included.

**Files:**
- Modify: `pnpm-workspace.yaml`
- Create: `packages/hometown-core/package.json`
- Create: `packages/hometown-core/tsconfig.json`
- Create: `packages/hometown-core/vitest.config.ts`
- Create: `packages/hometown-core/README.md`
- Create: `packages/hometown-core/src/index.ts`

- [ ] **Step 1: Add the new package to the workspace**

Edit `pnpm-workspace.yaml` — change from:

```yaml
packages:
  - "packages/extension"
  - "packages/mobile"
```

to:

```yaml
packages:
  - "packages/extension"
  - "packages/mobile"
  - "packages/hometown-core"
```

- [ ] **Step 2: Create the package directory and `package.json`**

```bash
mkdir -p packages/hometown-core/src
```

Create `packages/hometown-core/package.json`:

```json
{
  "name": "@hometown-security/hometown-core",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "description": "Deterministic, runtime-agnostic redaction engine for the HomeTown Security Suite",
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js"
    }
  },
  "files": ["dist"],
  "scripts": {
    "build": "tsc",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "lint": "eslint ."
  },
  "devDependencies": {
    "typescript": "^5.6.3",
    "vitest": "^2.1.8",
    "eslint": "^9.16.0",
    "typescript-eslint": "^8.18.0"
  }
}
```

(Versions mirror `packages/extension/package.json` — keep monorepo deps aligned.)

- [ ] **Step 3: Create `tsconfig.json`**

Create `packages/hometown-core/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": ["ES2020"],
    "strict": true,
    "noImplicitAny": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "outDir": "dist",
    "rootDir": "src",
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true
  },
  "include": ["src/**/*.ts"],
  "exclude": ["dist", "node_modules", "src/**/*.test.ts"]
}
```

Note: `lib: ["ES2020"]` deliberately excludes both `"DOM"` and `"node"` — this enforces Hard Rule 3 at the type level. The library cannot reference `window`, `document`, `fs`, `Buffer`, etc. because the TypeScript types are not in scope.

- [ ] **Step 4: Create `vitest.config.ts`**

Create `packages/hometown-core/vitest.config.ts`:

```ts
/// <reference types="vitest" />
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts']
  }
})
```

- [ ] **Step 5: Create the minimal `src/index.ts`**

Create `packages/hometown-core/src/index.ts`:

```ts
// Public surface of @hometown-security/hometown-core.
// Exports are added in subsequent tasks as the implementation lands.
export {}
```

The lone `export {}` makes this a module rather than a script, which TypeScript requires for an empty entry under strict ESM.

- [ ] **Step 6: Create `README.md` for the package**

Create `packages/hometown-core/README.md`:

```markdown
# @hometown-security/hometown-core

Deterministic, runtime-agnostic redaction engine for the HomeTown Security Suite.

Consumed by:
- `@hometown-security/extension` (HomeTown Clipboard)
- `@hometown-security/proxy` (HomeTown Proxy — planned)

## Hard rules

Four invariants govern this package. Violating any of them is a design regression, not a code-review nit. See:

`docs/superpowers/specs/2026-05-24-hometown-suite-restructure-and-core-design.md` §6.8

Summary:
1. **No bundling.** Build with `tsc` only. No `tsup`, `esbuild`, `rollup`, etc. in this package's deps.
2. **All detection patterns live in `docs/specs/detection_patterns.md`.** Patterns are re-implemented in `src/patterns/*.ts` with the source-of-truth header comment.
3. **Runtime-agnostic.** No Node-only or browser-only APIs. The same compiled output runs in MV3, Node ≥ 20, and browsers.
4. **Pure and deterministic.** No I/O, no mutation, no callbacks. Same input → identical output.

## Public API

`sanitize(text, options?)` — redacts secrets in `text` and returns the sanitized string.

(API surface lands incrementally; see the design doc for the full spec.)
```

- [ ] **Step 7: Install workspace deps and verify**

```bash
pnpm install
```

Expected: pnpm picks up the new package, installs its devDependencies, links it into the workspace.

```bash
pnpm verify
```

Expected: PASS. The new package has no source besides the empty `index.ts`, no tests, no lint config of its own (it inherits from monorepo root if present, or uses default ESLint config). If lint fails because of missing eslint config in the new package, add a minimal `packages/hometown-core/.eslintrc.cjs` that extends the same config as the extension package.

- [ ] **Step 8: Commit**

```bash
git fetch origin
git add pnpm-workspace.yaml packages/hometown-core/ pnpm-lock.yaml
git commit -m "$(cat <<'EOF'
Scaffold packages/hometown-core (empty package, workspace-registered)

Adds the shared redaction library to the workspace with the build
config that enforces Hard Rule 3 at the type level: tsconfig lib is
["ES2020"] only — neither "DOM" nor "node" — so window/document/fs/
Buffer etc. are unavailable to type-check against. Build is tsc only
(Hard Rule 1). No source logic yet; subsequent tasks add the public
API, placeholder constants, and the vertical-slice Stripe pattern.
EOF
)"
git push origin main
```

---

## Task 5: Implement placeholder constants

**Files:**
- Create: `packages/hometown-core/src/placeholders.ts`
- Create: `packages/hometown-core/src/placeholders.test.ts`
- Modify: `packages/hometown-core/src/index.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/hometown-core/src/placeholders.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { PLACEHOLDERS } from './placeholders'

describe('PLACEHOLDERS', () => {
  it('exports a frozen object so consumers cannot mutate the constants at runtime', () => {
    expect(Object.isFrozen(PLACEHOLDERS)).toBe(true)
  })

  it('uses the [REDACTED_*] format with uppercase ASCII underscore-separated tokens only', () => {
    for (const value of Object.values(PLACEHOLDERS)) {
      expect(value).toMatch(/^\[REDACTED_[A-Z][A-Z0-9_]*\]$/)
    }
  })

  it('includes every canonical category from the design doc §6.4', () => {
    const required = [
      'AWS_KEY',
      'AWS_SECRET',
      'STRIPE_KEY',
      'GITHUB_TOKEN',
      'OPENAI_KEY',
      'ANTHROPIC_KEY',
      'OPENROUTER_KEY',
      'GOOGLE_API_KEY',
      'SLACK_TOKEN',
      'SSN',
      'CREDIT_CARD',
      'DB_URI',
      'SECRET'
    ] as const
    for (const key of required) {
      expect(PLACEHOLDERS).toHaveProperty(key)
    }
  })

  it('contains no per-match suffixes, no character counts, no length hints (entropy leak guard)', () => {
    for (const value of Object.values(PLACEHOLDERS)) {
      expect(value).not.toMatch(/\d/)
      expect(value).not.toMatch(/[a-z]/)
    }
  })
})
```

- [ ] **Step 2: Run the test and verify it fails**

Run: `pnpm --filter @hometown-security/hometown-core test`

Expected: FAIL with `Cannot find module './placeholders'` or similar.

- [ ] **Step 3: Implement `placeholders.ts`**

Create `packages/hometown-core/src/placeholders.ts`:

```ts
// The canonical user-visible redaction strings. These are the only sanctioned
// values; consumers MUST NOT hard-code placeholder strings elsewhere.
//
// Format rule: [REDACTED_<UPPERCASE_CATEGORY>]. No suffixes, no length hints,
// no per-match counts — those would leak entropy about the original secret.
export const PLACEHOLDERS = Object.freeze({
  AWS_KEY: '[REDACTED_AWS_KEY]',
  AWS_SECRET: '[REDACTED_AWS_SECRET]',
  STRIPE_KEY: '[REDACTED_STRIPE_KEY]',
  GITHUB_TOKEN: '[REDACTED_GITHUB_TOKEN]',
  OPENAI_KEY: '[REDACTED_OPENAI_KEY]',
  ANTHROPIC_KEY: '[REDACTED_ANTHROPIC_KEY]',
  OPENROUTER_KEY: '[REDACTED_OPENROUTER_KEY]',
  GOOGLE_API_KEY: '[REDACTED_GOOGLE_API_KEY]',
  SLACK_TOKEN: '[REDACTED_SLACK_TOKEN]',
  SSN: '[REDACTED_SSN]',
  CREDIT_CARD: '[REDACTED_CREDIT_CARD]',
  DB_URI: '[REDACTED_DB_URI]',
  SECRET: '[REDACTED_SECRET]'
} as const)

export type PlaceholderKey = keyof typeof PLACEHOLDERS
```

- [ ] **Step 4: Re-export from `src/index.ts`**

Edit `packages/hometown-core/src/index.ts` to:

```ts
// Public surface of @hometown-security/hometown-core.
export { PLACEHOLDERS, type PlaceholderKey } from './placeholders'
```

- [ ] **Step 5: Run the test and verify it passes**

Run: `pnpm --filter @hometown-security/hometown-core test`

Expected: PASS — all four `placeholders` tests green.

- [ ] **Step 6: Verify the full chain**

Run: `pnpm verify`

Expected: PASS — typecheck, lint, all package tests, e2e all green.

- [ ] **Step 7: Commit**

```bash
git fetch origin
git add packages/hometown-core/src/placeholders.ts packages/hometown-core/src/placeholders.test.ts packages/hometown-core/src/index.ts
git commit -m "$(cat <<'EOF'
hometown-core: add frozen PLACEHOLDERS constants + format invariants

PLACEHOLDERS is the single source of redaction strings. Tests guard
the [REDACTED_UPPERCASE] format and the no-digits/no-lowercase rule
(those would leak entropy about the original secret's shape).
EOF
)"
git push origin main
```

---

## Task 6: Implement the vertical-slice Stripe live-key pattern

This task validates the architecture end-to-end with one real detection. **Stripe was chosen over AWS as the vertical slice** because Stripe's `detection_patterns.md` entry includes the explicit `sk_test_` zero-weight exclusion — exercising the "MUST NOT redact this lookalike" path that proves the architecture handles nuance. AWS access keys would not have exercised that path. Subsequent patterns from `detection_patterns.md` follow this exact same shape and live in their own follow-up plans.

**Files:**
- Create: `packages/hometown-core/src/patterns/stripe.ts`
- Create: `packages/hometown-core/src/patterns/stripe.test.ts`
- Create: `packages/hometown-core/src/patterns/index.ts`

**Reference fixtures** (from Stripe's public documentation — safe to commit):
- Test secret key (must NEVER redact): `sk_test_4eC39HqLyjWDarjtT1zdp7dc`
- Test publishable key (must NEVER redact): `pk_test_TYooMQauvdEDq54NiTphI7jx`
- Synthetic live key for tests (NOT a real key — `sk_live_` prefix + 32 random alnum chars): `sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz`

- [ ] **Step 1: Write the failing test**

Create `packages/hometown-core/src/patterns/stripe.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { stripeLiveKeyPattern } from './stripe'
import { PLACEHOLDERS } from '../placeholders'

describe('stripeLiveKeyPattern', () => {
  it('exposes a name matching the detection_patterns.md category', () => {
    expect(stripeLiveKeyPattern.name).toBe('stripe.live_key')
  })

  it('uses the STRIPE_KEY placeholder', () => {
    expect(stripeLiveKeyPattern.placeholder).toBe(PLACEHOLDERS.STRIPE_KEY)
  })

  describe('true positives', () => {
    it('matches a canonical Stripe live secret key', () => {
      const input = 'sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz'
      const matches = [...input.matchAll(stripeLiveKeyPattern.matcher)]
      expect(matches.length).toBe(1)
      expect(matches[0]?.[0]).toBe('sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz')
    })

    it('matches a Stripe live key embedded in prose', () => {
      const input = 'Use key sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz for prod'
      const matches = [...input.matchAll(stripeLiveKeyPattern.matcher)]
      expect(matches.length).toBe(1)
    })

    it('matches multiple Stripe live keys in one input', () => {
      const input = 'sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz and sk_live_99ZzYyXxWwVvUuTtSsRrQqPpOoNn'
      const matches = [...input.matchAll(stripeLiveKeyPattern.matcher)]
      expect(matches.length).toBe(2)
    })
  })

  describe('false positives (must NOT match)', () => {
    it('does NOT match a Stripe TEST secret key (sk_test_ is documented-safe)', () => {
      const input = 'sk_test_4eC39HqLyjWDarjtT1zdp7dc'
      expect([...input.matchAll(stripeLiveKeyPattern.matcher)]).toHaveLength(0)
    })

    it('does NOT match a Stripe TEST publishable key (pk_test_)', () => {
      const input = 'pk_test_TYooMQauvdEDq54NiTphI7jx'
      expect([...input.matchAll(stripeLiveKeyPattern.matcher)]).toHaveLength(0)
    })

    it('does not match a UUID', () => {
      const input = '550e8400-e29b-41d4-a716-446655440000'
      expect([...input.matchAll(stripeLiveKeyPattern.matcher)]).toHaveLength(0)
    })

    it('does not match a too-short sk_live_-prefixed string', () => {
      const input = 'sk_live_short' // only 5 chars after the prefix; spec requires 24+
      expect([...input.matchAll(stripeLiveKeyPattern.matcher)]).toHaveLength(0)
    })

    it('does not match prose mentioning "sk_live" without the underscore + 24-char body', () => {
      const input = 'the sk_live prefix is used for production keys'
      expect([...input.matchAll(stripeLiveKeyPattern.matcher)]).toHaveLength(0)
    })

    it('does not match a placeholder string from a prior sanitization', () => {
      const input = '[REDACTED_STRIPE_KEY]'
      expect([...input.matchAll(stripeLiveKeyPattern.matcher)]).toHaveLength(0)
    })
  })
})
```

- [ ] **Step 2: Run the test and verify it fails**

Run: `pnpm --filter @hometown-security/hometown-core test`

Expected: FAIL with `Cannot find module './stripe'`.

- [ ] **Step 3: Implement `patterns/stripe.ts` with the mandatory source-of-truth header**

Create `packages/hometown-core/src/patterns/stripe.ts`:

```ts
// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
//
// Category: Stripe Live secret key
// Pattern:  sk_live_[a-zA-Z0-9]{24,}
// Provenance: Stripe API key format (vendor public docs)
// FP risk:  low (sk_live_ prefix is vendor-specific; the {24,} body length
//           prevents matching prose mentions of "sk_live")
//
// EXPLICIT EXCLUSION enforced by the regex prefix: Stripe TEST keys
// (sk_test_..., pk_test_...) are designed by Stripe to be shareable in docs
// and examples — they are NOT secrets. The sk_live_ prefix in this matcher
// guarantees test keys are never matched. See detection_patterns.md
// "Stripe Test (EXPLICIT EXCLUSION)" section.
import { PLACEHOLDERS } from '../placeholders'

export const stripeLiveKeyPattern = {
  name: 'stripe.live_key' as const,
  matcher: /sk_live_[a-zA-Z0-9]{24,}/g,
  placeholder: PLACEHOLDERS.STRIPE_KEY
} as const
```

- [ ] **Step 4: Create the pattern registry**

Create `packages/hometown-core/src/patterns/index.ts`:

```ts
// Central registry of all detection patterns. sanitize() iterates this list
// in order; see sanitize.ts for the execution-order contract.
//
// Adding a new pattern: implement it in its own file with the source-of-truth
// header (see ./stripe.ts), then add it to PATTERNS below. Place
// more-specific patterns before more-general ones — order determines who
// wins on overlapping matches.
import { stripeLiveKeyPattern } from './stripe'

export interface Pattern {
  readonly name: string
  readonly matcher: RegExp
  readonly placeholder: string
}

export const PATTERNS: readonly Pattern[] = Object.freeze([
  stripeLiveKeyPattern
])
```

- [ ] **Step 5: Run the test and verify it passes**

Run: `pnpm --filter @hometown-security/hometown-core test`

Expected: PASS — all `stripeLiveKeyPattern` tests green, including the critical `sk_test_` and `pk_test_` non-redaction cases.

- [ ] **Step 6: Commit**

```bash
git fetch origin
git add packages/hometown-core/src/patterns/
git commit -m "$(cat <<'EOF'
hometown-core: add Stripe live-key pattern as the vertical slice

Implements one detection end-to-end (header comment, pattern module,
central registry) so subsequent patterns from detection_patterns.md
follow this exact shape. Stripe chosen because the sk_test_ explicit
exclusion (zero-weight in detection_patterns.md) exercises the "must
NOT redact this documented-safe lookalike" path — proves the
architecture handles vendor-aware nuance from day one.
EOF
)"
git push origin main
```

---

## Task 7: Implement `sanitize()` orchestration

**Files:**
- Create: `packages/hometown-core/src/sanitize.ts`
- Create: `packages/hometown-core/src/sanitize.test.ts`
- Modify: `packages/hometown-core/src/index.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/hometown-core/src/sanitize.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { sanitize } from './sanitize'
import { PLACEHOLDERS } from './placeholders'

const LIVE_KEY_A = 'sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz'
const LIVE_KEY_B = 'sk_live_99ZzYyXxWwVvUuTtSsRrQqPpOoNn'
const STRIPE_TEST_SECRET = 'sk_test_4eC39HqLyjWDarjtT1zdp7dc'

describe('sanitize()', () => {
  describe('basic redaction', () => {
    it('returns the input unchanged when no patterns match', () => {
      const input = 'hello world, nothing sensitive here'
      expect(sanitize(input)).toBe(input)
    })

    it('redacts a standalone Stripe live key', () => {
      expect(sanitize(LIVE_KEY_A)).toBe(PLACEHOLDERS.STRIPE_KEY)
    })

    it('redacts a Stripe live key embedded in prose', () => {
      const out = sanitize(`Use key ${LIVE_KEY_A} for prod`)
      expect(out).toBe(`Use key ${PLACEHOLDERS.STRIPE_KEY} for prod`)
    })

    it('redacts multiple Stripe live keys in one input', () => {
      const out = sanitize(`${LIVE_KEY_A} and ${LIVE_KEY_B}`)
      expect(out).toBe(`${PLACEHOLDERS.STRIPE_KEY} and ${PLACEHOLDERS.STRIPE_KEY}`)
    })

    it('does NOT redact a Stripe TEST key (documented-safe, must pass through)', () => {
      expect(sanitize(STRIPE_TEST_SECRET)).toBe(STRIPE_TEST_SECRET)
    })

    it('does NOT redact a UUID', () => {
      const input = '550e8400-e29b-41d4-a716-446655440000'
      expect(sanitize(input)).toBe(input)
    })
  })

  describe('execution-order contract', () => {
    it('preserves the non-secret prose around each match exactly', () => {
      const out = sanitize(`prefix ${LIVE_KEY_A} middle ${LIVE_KEY_B} suffix`)
      expect(out).toBe(
        `prefix ${PLACEHOLDERS.STRIPE_KEY} middle ${PLACEHOLDERS.STRIPE_KEY} suffix`
      )
    })

    it('idempotent: sanitize(sanitize(x)) === sanitize(x)', () => {
      const inputs = [
        'plain text',
        LIVE_KEY_A,
        `mixed ${LIVE_KEY_A} ${STRIPE_TEST_SECRET}`,
        `${LIVE_KEY_A}\n${LIVE_KEY_B}\n`,
        ''
      ]
      for (const input of inputs) {
        const once = sanitize(input)
        const twice = sanitize(once)
        expect(twice).toBe(once)
      }
    })

    it('passthrough: literal placeholder strings in input are not re-matched', () => {
      const input = `existing ${PLACEHOLDERS.STRIPE_KEY} survives`
      expect(sanitize(input)).toBe(input)
    })

    it('passthrough: a mix of literal placeholders and real keys redacts only the real keys', () => {
      const input = `prior ${PLACEHOLDERS.STRIPE_KEY}, new ${LIVE_KEY_A}`
      const expected = `prior ${PLACEHOLDERS.STRIPE_KEY}, new ${PLACEHOLDERS.STRIPE_KEY}`
      expect(sanitize(input)).toBe(expected)
    })
  })

  describe('API surface', () => {
    it('accepts an options argument (strict-mode plumbing exists even if no strict-only patterns yet)', () => {
      expect(sanitize('hello', { strict: true })).toBe('hello')
      expect(sanitize('hello', { strict: false })).toBe('hello')
      expect(sanitize('hello', {})).toBe('hello')
      expect(sanitize('hello')).toBe('hello')
    })

    it('is a pure function (calling repeatedly returns the same output)', () => {
      const first = sanitize(LIVE_KEY_A)
      const second = sanitize(LIVE_KEY_A)
      const third = sanitize(LIVE_KEY_A)
      expect(first).toBe(second)
      expect(second).toBe(third)
    })

    it('does not mutate the input string (strings are immutable in JS, but verify the API contract)', () => {
      sanitize(LIVE_KEY_A)
      expect(LIVE_KEY_A).toBe('sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz')
    })
  })

  describe('edge cases', () => {
    it('handles the empty string', () => {
      expect(sanitize('')).toBe('')
    })

    it('handles whitespace-only input', () => {
      expect(sanitize('   \n\t   ')).toBe('   \n\t   ')
    })

    it('handles a key at the very start of the input', () => {
      expect(sanitize(`${LIVE_KEY_A} trails`)).toBe(`${PLACEHOLDERS.STRIPE_KEY} trails`)
    })

    it('handles a key at the very end of the input', () => {
      expect(sanitize(`leads ${LIVE_KEY_A}`)).toBe(`leads ${PLACEHOLDERS.STRIPE_KEY}`)
    })
  })
})
```

- [ ] **Step 2: Run the test and verify it fails**

Run: `pnpm --filter @hometown-security/hometown-core test`

Expected: FAIL with `Cannot find module './sanitize'`.

- [ ] **Step 3: Implement `sanitize.ts`**

Create `packages/hometown-core/src/sanitize.ts`:

```ts
import { PATTERNS } from './patterns'

export interface SanitizeOptions {
  /**
   * Enable high-entropy / strict-only patterns. Off by default — strict mode
   * trades higher false-positive risk for catching unknown-shape secrets.
   * (No strict-only patterns exist in the current scaffold; the option is
   * wired so adding them later is a non-breaking change.)
   */
  readonly strict?: boolean
}

/**
 * Redact secrets in `text` and return the sanitized string. Pure function:
 * no I/O, no mutation, no callbacks. Same input always produces the same
 * output.
 *
 * EXECUTION-ORDER CONTRACT
 *
 *   Sequential application: patterns are applied in registry order (the
 *   order they appear in PATTERNS in src/patterns/index.ts). Each pattern's
 *   replacement runs on the OUTPUT of the previous pattern. This means a
 *   pattern listed later cannot un-redact what an earlier pattern matched —
 *   placeholders are uppercase bracketed and no detection pattern matches
 *   them.
 *
 *   Conflict handling: on overlapping matches between two patterns, the
 *   pattern listed earlier in PATTERNS wins (because it runs first and
 *   replaces the substring with its placeholder before the next pattern
 *   sees it). Therefore: place MORE-SPECIFIC patterns (vendor-prefixed,
 *   high-confidence) BEFORE more-general patterns (high-entropy
 *   catch-alls) in the registry.
 *
 *   Idempotency: sanitize(sanitize(x)) === sanitize(x). Guaranteed by
 *   construction — the placeholder format [REDACTED_*] is designed so no
 *   detection pattern matches it.
 *
 * BIAS
 *
 *   When in doubt, do NOT redact. False positives are worse than false
 *   negatives. See CLAUDE.md §9 and docs/specs/non_goals.md.
 */
export function sanitize(text: string, _options?: SanitizeOptions): string {
  let result = text
  for (const pattern of PATTERNS) {
    result = result.replace(pattern.matcher, pattern.placeholder)
  }
  return result
}
```

Note: `_options` is prefixed with `_` to signal "intentionally unused" to ESLint — strict-mode patterns don't exist in this scaffold plan; the parameter exists to lock the API surface so adding strict-mode patterns later is a non-breaking change.

- [ ] **Step 4: Re-export from `src/index.ts`**

Edit `packages/hometown-core/src/index.ts` to:

```ts
// Public surface of @hometown-security/hometown-core.
export { sanitize, type SanitizeOptions } from './sanitize'
export { PLACEHOLDERS, type PlaceholderKey } from './placeholders'
```

- [ ] **Step 5: Run the test and verify it passes**

Run: `pnpm --filter @hometown-security/hometown-core test`

Expected: PASS — all `sanitize()` tests green.

- [ ] **Step 6: Verify the full chain**

Run: `pnpm verify`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git fetch origin
git add packages/hometown-core/src/sanitize.ts packages/hometown-core/src/sanitize.test.ts packages/hometown-core/src/index.ts
git commit -m "$(cat <<'EOF'
hometown-core: add sanitize() with execution-order + idempotency contract

sanitize(text, options?) iterates PATTERNS in registry order; later
patterns run on the output of earlier ones, so more-specific patterns
should be registered first. Idempotency guaranteed by construction —
the [REDACTED_*] placeholder format is unmatched by any detection
pattern. Tests cover redaction, the sk_test_ passthrough, literal
placeholder passthrough, double-sanitize idempotency, and edge cases
(empty, whitespace, start, end). options.strict is wired but unused;
locks the API surface for future strict-only patterns.
EOF
)"
git push origin main
```

---

## Task 8: Add the package-invariants test (Hard Rules 1, 2, and 3 enforcement)

This is the mechanical guardrail. Three of the four hard rules are made executable here. If a future PR adds `tsup` to deps, drops the source-of-truth header from a `patterns/*.ts` file, or sneaks `import 'node:fs'` into a non-test source file, this test fails and `pnpm verify` (run by CI) refuses the change.

**Files:**
- Create: `packages/hometown-core/src/package-invariants.test.ts`

- [ ] **Step 1: Write the test**

This test asserts current state and runs in node (vitest's default environment for this package). It reads the package's own `package.json`, walks `src/patterns/`, and scans all non-test source files for forbidden imports / globals.

Create `packages/hometown-core/src/package-invariants.test.ts`:

```ts
// Mechanical enforcement of the design doc's hard rules. See:
// docs/superpowers/specs/2026-05-24-hometown-suite-restructure-and-core-design.md §6.8
//
// This test file deliberately uses node:fs / node:path. Those are allowed in
// tests (which run in a node-only environment); the runtime-agnostic rule
// applies to NON-test source files only, which this test enforces.
import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, dirname, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const packageRoot = join(__dirname, '..')
const srcDir = __dirname
const patternsDir = join(__dirname, 'patterns')

const SOURCE_OF_TRUTH_HEADER = '// Source of truth: docs/specs/detection_patterns.md'

const FORBIDDEN_BUNDLERS = [
  'tsup',
  'esbuild',
  'rollup',
  'vite',
  'webpack',
  'parcel',
  '@swc/core',
  'turbopack'
] as const

// Hard Rule 3 scan list. Patterns are regexes applied to file CONTENT. The
// scan excludes *.test.ts and *.bench.ts files because those legitimately
// need node APIs.
const FORBIDDEN_REFERENCES = [
  { name: "Node 'fs' module import",       regex: /from\s+['"](?:node:)?fs['"]/ },
  { name: "Node 'path' module import",     regex: /from\s+['"](?:node:)?path['"]/ },
  { name: "Node 'os' module import",       regex: /from\s+['"](?:node:)?os['"]/ },
  { name: "Node 'process' module import",  regex: /from\s+['"](?:node:)?process['"]/ },
  { name: "Node 'child_process' import",   regex: /from\s+['"](?:node:)?child_process['"]/ },
  { name: "Node 'url' module import",      regex: /from\s+['"](?:node:)?url['"]/ },
  { name: "Node 'stream' module import",   regex: /from\s+['"](?:node:)?stream['"]/ },
  { name: "Node 'crypto' module import",   regex: /from\s+['"](?:node:)?crypto['"]/ },
  { name: 'Buffer global reference',       regex: /\bBuffer\b/ },
  { name: 'process.* global reference',    regex: /\bprocess\./ },
  { name: 'window.* global reference',     regex: /\bwindow\./ },
  { name: 'document.* global reference',   regex: /\bdocument\./ },
  { name: 'chrome.* extension API',        regex: /\bchrome\./ },
  { name: 'navigator.* global reference',  regex: /\bnavigator\./ },
  { name: 'localStorage global reference', regex: /\blocalStorage\b/ },
  { name: 'sessionStorage global reference', regex: /\bsessionStorage\b/ },
  { name: 'globalThis property access',    regex: /\bglobalThis\./ }
] as const

// Walk src/ recursively and return all .ts file paths
function walkTypeScriptFiles(dir: string): string[] {
  const entries = readdirSync(dir)
  const files: string[] = []
  for (const entry of entries) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) {
      files.push(...walkTypeScriptFiles(full))
    } else if (entry.endsWith('.ts')) {
      files.push(full)
    }
  }
  return files
}

const allTypeScriptFiles = walkTypeScriptFiles(srcDir)
const runtimeSourceFiles = allTypeScriptFiles.filter(
  (f) => !f.endsWith('.test.ts') && !f.endsWith('.bench.ts')
)

describe('Hard Rule 1: no bundler in hometown-core package.json', () => {
  const pkg = JSON.parse(
    readFileSync(join(packageRoot, 'package.json'), 'utf8')
  ) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> }

  const allDeps = {
    ...(pkg.dependencies ?? {}),
    ...(pkg.devDependencies ?? {})
  }

  for (const bundler of FORBIDDEN_BUNDLERS) {
    it(`does not depend on "${bundler}" (would violate Hard Rule 1)`, () => {
      expect(allDeps).not.toHaveProperty(bundler)
    })
  }
})

describe('Hard Rule 2: every patterns/*.ts file carries the source-of-truth header', () => {
  const patternFiles = readdirSync(patternsDir).filter(
    (f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && f !== 'index.ts'
  )

  it('finds at least one pattern file (sanity)', () => {
    expect(patternFiles.length).toBeGreaterThan(0)
  })

  for (const file of patternFiles) {
    it(`${file} starts with the source-of-truth header`, () => {
      const content = readFileSync(join(patternsDir, file), 'utf8')
      expect(content.startsWith(SOURCE_OF_TRUTH_HEADER)).toBe(true)
    })
  }
})

describe('Hard Rule 3: runtime source files use no Node-only or browser-only APIs', () => {
  it('finds at least one runtime source file (sanity)', () => {
    expect(runtimeSourceFiles.length).toBeGreaterThan(0)
  })

  for (const filePath of runtimeSourceFiles) {
    const relativePath = relative(srcDir, filePath).split(sep).join('/')
    const content = readFileSync(filePath, 'utf8')

    for (const { name, regex } of FORBIDDEN_REFERENCES) {
      it(`${relativePath} does not contain: ${name}`, () => {
        expect(content).not.toMatch(regex)
      })
    }
  }
})
```

- [ ] **Step 2: Run the test and verify it passes (current state is compliant)**

Run: `pnpm --filter @hometown-security/hometown-core test`

Expected: PASS. Rule 1 — `package.json` has no bundlers (Task 4 omitted them). Rule 2 — `stripe.ts` carries the header (Task 6 wrote it correctly). Rule 3 — `placeholders.ts`, `sanitize.ts`, `patterns/index.ts`, `patterns/stripe.ts` use only standard JS / TypeScript with no forbidden APIs.

- [ ] **Step 3: Verify the full chain**

Run: `pnpm verify`

Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git fetch origin
git add packages/hometown-core/src/package-invariants.test.ts
git commit -m "$(cat <<'EOF'
hometown-core: enforce Hard Rules 1, 2, and 3 via package-invariants test

Mechanical guardrails for the three invariants most likely to erode
under future "optimization" or "convenience" PRs:
  - Rule 1: no bundler in this package's deps (tsup, esbuild, rollup,
    vite, webpack, parcel, @swc/core, turbopack all blocked)
  - Rule 2: every src/patterns/*.ts file (excluding index.ts and
    .test.ts) must start with the source-of-truth header pointing
    at docs/specs/detection_patterns.md
  - Rule 3: no runtime source file (non-test, non-bench) may import
    Node modules (fs, path, os, process, child_process, url, stream,
    crypto) or reference Node/browser globals (Buffer, process.*,
    window, document, chrome, navigator, localStorage, etc.)

Rule 4 (purity/determinism) is enforced by the determinism tests in
the next task — runtime behavior, not static structure.
EOF
)"
git push origin main
```

---

## Task 9: Add determinism + performance assertion tests

**Files:**
- Create: `packages/hometown-core/src/determinism.test.ts`
- Create: `packages/hometown-core/src/performance.test.ts`

- [ ] **Step 1: Write the determinism test**

Create `packages/hometown-core/src/determinism.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { sanitize } from './sanitize'
import { PATTERNS } from './patterns'

const LIVE_A = 'sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz'
const LIVE_B = 'sk_live_99ZzYyXxWwVvUuTtSsRrQqPpOoNn'
const TEST_KEY = 'sk_test_4eC39HqLyjWDarjtT1zdp7dc'

describe('Hard Rule 4 — determinism (Rule 4 made executable)', () => {
  const cases: ReadonlyArray<{ label: string; input: string }> = [
    { label: 'empty string',           input: '' },
    { label: 'plain text, no secrets', input: 'plain text with no secrets' },
    { label: 'whitespace only',        input: '   \n\t   ' },
    { label: 'one live key inline',    input: `prefix ${LIVE_A} suffix` },
    { label: 'two live keys',          input: `${LIVE_A} and ${LIVE_B}` },
    { label: 'live + test mix',        input: `live=${LIVE_A} test=${TEST_KEY}` },
    { label: 'unicode + key',          input: `café — résumé — ${LIVE_A} — naïve` },
    { label: 'multi-line keys',        input: `${LIVE_A}\n${LIVE_B}\nline three` },
    { label: 'key at very start',      input: `${LIVE_A} trailing` },
    { label: 'key at very end',        input: `leading ${LIVE_A}` },
    { label: 'long prose mixed',       input: ('lorem '.repeat(50) + LIVE_A + ' '.repeat(20) + LIVE_B).trim() }
  ]

  describe('1000-call same-input stability per case', () => {
    for (const { label, input } of cases) {
      it(`${label}: identical output across 1000 calls`, () => {
        const expected = sanitize(input)
        for (let i = 0; i < 1000; i++) {
          expect(sanitize(input)).toBe(expected)
        }
      })
    }
  })

  it('cross-input interleaving does not bleed state: A and B outputs stay stable when calls are interleaved', () => {
    const A = `prefix ${LIVE_A} suffix`
    const B = `prefix ${LIVE_B} suffix`
    const expectedA = sanitize(A)
    const expectedB = sanitize(B)
    for (let i = 0; i < 500; i++) {
      expect(sanitize(A)).toBe(expectedA)
      expect(sanitize(B)).toBe(expectedB)
      expect(sanitize('')).toBe('')
      expect(sanitize(B)).toBe(expectedB)
      expect(sanitize(A)).toBe(expectedA)
    }
  })

  it('idempotent: sanitize(sanitize(x)) === sanitize(x) across all cases', () => {
    for (const { input } of cases) {
      const once = sanitize(input)
      const twice = sanitize(once)
      const thrice = sanitize(twice)
      expect(twice).toBe(once)
      expect(thrice).toBe(once)
    }
  })

  it('PATTERNS registry is frozen — sanitize calls cannot mutate the pattern list', () => {
    expect(Object.isFrozen(PATTERNS)).toBe(true)
    const lengthBefore = PATTERNS.length
    for (const { input } of cases) {
      sanitize(input)
    }
    expect(PATTERNS.length).toBe(lengthBefore)
    for (const pattern of PATTERNS) {
      expect(Object.isFrozen(pattern)).toBe(true)
    }
  })

  it('pattern matcher regexes carry the global flag — re-using them across calls is safe', () => {
    // RegExp.prototype.lastIndex is stateful when the /g flag is set AND
    // exec/test are used. String.prototype.replace resets lastIndex correctly,
    // but verify the contract: the matcher's .lastIndex returns to 0 after
    // each sanitize() call regardless of input.
    for (const { input } of cases) {
      sanitize(input)
      for (const pattern of PATTERNS) {
        expect(pattern.matcher.lastIndex).toBe(0)
      }
    }
  })

  it('produces stable output across a 50-case generated corpus, 100 calls each', () => {
    const corpus: string[] = []
    for (let i = 0; i < 50; i++) {
      const prose = 'word '.repeat(i + 1)
      const keys = i % 3 === 0 ? '' : `${LIVE_A}${i % 2 === 0 ? ` ${LIVE_B}` : ''}`
      const trailing = i % 4 === 0 ? '' : ` and a ${TEST_KEY}`
      corpus.push(`${prose}${keys}${trailing}`)
    }

    for (const input of corpus) {
      const expected = sanitize(input)
      for (let i = 0; i < 100; i++) {
        expect(sanitize(input)).toBe(expected)
      }
    }
  })
})
```

- [ ] **Step 2: Write the performance assertion test**

Create `packages/hometown-core/src/performance.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { sanitize } from './sanitize'

describe('performance: bounded latency on realistic inputs', () => {
  it('processes a 50KB input with embedded secrets in under 50ms', () => {
    const chunk =
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit. ' +
      'Use key sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz for staging and ' +
      'sk_live_99ZzYyXxWwVvUuTtSsRrQqPpOoNn for prod. Other prose follows. '
    const input = chunk.repeat(Math.ceil(50_000 / chunk.length)).slice(0, 50_000)
    expect(input.length).toBe(50_000)

    const start = performance.now()
    const out = sanitize(input)
    const elapsed = performance.now() - start

    expect(out).not.toBe(input) // some redactions happened
    expect(elapsed).toBeLessThan(50)
  })

  it('processes a 50KB input with zero secrets in under 50ms (no-op path)', () => {
    const input = 'Lorem ipsum dolor sit amet. '.repeat(Math.ceil(50_000 / 28)).slice(0, 50_000)
    expect(input.length).toBe(50_000)

    const start = performance.now()
    const out = sanitize(input)
    const elapsed = performance.now() - start

    expect(out).toBe(input)
    expect(elapsed).toBeLessThan(50)
  })
})
```

- [ ] **Step 3: Run the tests and verify they pass**

Run: `pnpm --filter @hometown-security/hometown-core test`

Expected: PASS — both files green. If the performance test is flaky on slower CI hardware, the 50ms budget can be relaxed via env var in a follow-up plan; do NOT silently inflate the budget in this task.

- [ ] **Step 4: Verify the full chain**

Run: `pnpm verify`

Expected: PASS — typecheck + lint + all packages' tests + e2e all green.

- [ ] **Step 5: Commit**

```bash
git fetch origin
git add packages/hometown-core/src/determinism.test.ts packages/hometown-core/src/performance.test.ts
git commit -m "$(cat <<'EOF'
hometown-core: add strengthened determinism + performance tests

Determinism suite makes Hard Rule 4 executable across five distinct
axes:
  - 1000-call same-input stability per case (11 cases)
  - Cross-input interleaving (A/B/empty/B/A x 500) — no state bleed
  - Idempotency (sanitize x1, x2, x3 all identical)
  - Frozen PATTERNS registry + frozen pattern entries (no mutation
    after any number of calls)
  - Regex .lastIndex returns to 0 after each call (catches the
    classic stateful-/g-flag bug)
  - 50-case generated corpus, 100 calls each

Performance: 50KB input under 50ms, both with-secrets and no-op
paths. Per design doc §6.5; gate separate from the exploratory
bench target wired in Task 10.
EOF
)"
git push origin main
```

---

## Task 10: Wire `pnpm bench` infrastructure

Design doc §6.5 calls for a benchmark target. Vitest has built-in bench support (`*.bench.ts` files run via `vitest bench`). This task adds one minimal benchmark so the infrastructure exists; future detection plans can add their own bench cases without re-scaffolding.

**Files:**
- Create: `packages/hometown-core/src/sanitize.bench.ts`
- Modify: `packages/hometown-core/package.json` (add `bench` script)
- Modify: `package.json` (root — add `bench` script that delegates via `pnpm -r --if-present bench`)

- [ ] **Step 1: Create the benchmark file**

Create `packages/hometown-core/src/sanitize.bench.ts`:

```ts
import { bench, describe } from 'vitest'
import { sanitize } from './sanitize'

const chunk =
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit. ' +
  'Use key sk_live_51AbCdEfGhIjKlMnOpQrStUvWxYz for staging and ' +
  'sk_live_99ZzYyXxWwVvUuTtSsRrQqPpOoNn for prod. Other prose follows. '

const input50kb = chunk.repeat(Math.ceil(50_000 / chunk.length)).slice(0, 50_000)
const input1kb = chunk.repeat(Math.ceil(1_000 / chunk.length)).slice(0, 1_000)
const inputEmpty = ''

describe('sanitize() throughput', () => {
  bench('empty string', () => {
    sanitize(inputEmpty)
  })

  bench('1KB prose with embedded Stripe live keys', () => {
    sanitize(input1kb)
  })

  bench('50KB prose with embedded Stripe live keys', () => {
    sanitize(input50kb)
  })
})
```

- [ ] **Step 2: Add the `bench` script to the package's `package.json`**

Edit `packages/hometown-core/package.json` `scripts` to add:

```json
"bench": "vitest bench --run"
```

The final `scripts` block should look like:

```json
"scripts": {
  "build": "tsc",
  "typecheck": "tsc --noEmit",
  "test": "vitest run",
  "test:watch": "vitest",
  "bench": "vitest bench --run",
  "lint": "eslint ."
}
```

- [ ] **Step 3: Add the root `bench` script for convenience**

Edit the root `package.json` `scripts` and add (placed after `verify`):

```json
"bench": "pnpm -r --if-present bench"
```

This lets the founder run `pnpm bench` from the repo root and it fans out to any package that defines a bench script. Other packages don't have benches today; the `--if-present` makes that a no-op.

- [ ] **Step 4: Verify the bench runs**

```bash
pnpm --filter @hometown-security/hometown-core bench
```

Expected: vitest runs the three benchmarks and prints throughput (ops/sec) per case. The exact numbers aren't asserted — this is a measurement tool, not a regression gate (the regression gate is `performance.test.ts` in Task 9).

- [ ] **Step 5: Verify `pnpm verify` still passes (benches don't run in verify by design)**

```bash
pnpm verify
```

Expected: PASS — `vitest run` does NOT execute `*.bench.ts` by default, so the bench file is invisible to the test suite. This is intentional: benches are exploratory, not gates.

- [ ] **Step 6: Commit**

```bash
git fetch origin
git add packages/hometown-core/src/sanitize.bench.ts packages/hometown-core/package.json package.json
git commit -m "$(cat <<'EOF'
hometown-core: wire pnpm bench infrastructure (vitest bench)

Adds vitest bench scaffolding per design doc §6.5. Three baseline
cases (empty, 1KB, 50KB) so future detection plans have a place to
add their own bench cases. Benches run via "pnpm bench" at the root
or "pnpm --filter @hometown-security/hometown-core bench". They are
NOT part of pnpm verify — benches are exploratory measurements, the
regression gate stays in performance.test.ts.
EOF
)"
git push origin main
```

---

## Task 11: Final end-to-end verification (no commit)

**Files:** none (verification only).

- [ ] **Step 1: Confirm no stale "Clipboard Sanitizer" references remain in source or docs**

```bash
grep -rn "Clipboard Sanitizer\|clipboard_sanitizer.md" packages/ docs/specs README.md CLAUDE.md
```

Expected output: zero matches, OR only intentional historical references inside changelog/preamble sections you preserved in Task 2.

- [ ] **Step 2: Confirm `hometown-core` is properly registered and built**

```bash
pnpm install
pnpm --filter @hometown-security/hometown-core build
ls packages/hometown-core/dist/
```

Expected: `index.js`, `index.d.ts`, plus the same for `placeholders`, `sanitize`, and `patterns/*`.

- [ ] **Step 3: Confirm `pnpm verify` is green from a clean state**

```bash
pnpm verify
```

Expected: typecheck, lint, all unit tests, all e2e tests pass.

- [ ] **Step 4: Confirm `git status` is clean and `origin/main` is in sync**

```bash
git status
git fetch origin
git log --oneline -10 origin/main..HEAD
git log --oneline -10 HEAD..origin/main
```

Expected: working tree clean; no commits ahead or behind origin/main (all 9 commits from Tasks 1–9 pushed).

- [ ] **Step 5: Report completion to the founder**

Summarize: which tasks landed, the commit SHAs, that `pnpm verify` is green, and that the follow-up work (remaining detection categories from `detection_patterns.md`, and migrating the extension to consume `hometown-core`) is queued for future plans.

---

## Acceptance criteria for this plan as a whole

- [ ] CLAUDE.md reflects the Suite framing and the three-way constraint split (Task 1)
- [ ] `docs/specs/clipboard_sanitizer.md` renamed to `hometown_clipboard.md` with `git mv`; all referencing docs and the root README updated (Task 2)
- [ ] All user-facing "Clipboard Sanitizer" references in the extension package replaced with "HomeTown Clipboard" (Task 3)
- [ ] `packages/hometown-core` exists, builds with `tsc` only, runs tests with vitest (Task 4)
- [ ] `PLACEHOLDERS` constant exports all canonical placeholder strings, frozen, format-validated (Task 5)
- [ ] `stripeLiveKeyPattern` exists in `src/patterns/stripe.ts` with the source-of-truth header, true-positive coverage, and false-positive guards (critically: `sk_test_` + `pk_test_` must NOT redact) (Task 6)
- [ ] `sanitize(text, options?)` is the public entry point; documented execution-order + conflict-handling contract; pure deterministic; idempotent by construction (Task 7)
- [ ] `package-invariants.test.ts` enforces Hard Rule 1 (no bundler deps), Hard Rule 2 (source-of-truth header present), and Hard Rule 3 (no Node-only or browser-only imports/globals in runtime source) mechanically (Task 8)
- [ ] Strengthened determinism suite (1000-call, interleave, idempotency, frozen registry, regex lastIndex, 50-case corpus) + performance (50KB <50ms) tests run as part of `pnpm verify` (Task 9)
- [ ] `pnpm bench` infrastructure wired with baseline cases (Task 10)
- [ ] `pnpm verify` green end-to-end (Task 11)
- [ ] All 10 commits pushed to `origin/main`; founder review-ready

## Out of scope (queued for future plans)

- Implementing the remaining detection categories from `docs/specs/detection_patterns.md` (Anthropic, OpenAI, OpenRouter, GitHub PAT, Stripe, Google API, Slack, crypto, DB URI, plus the proposed SSN and Luhn-validated credit-card additions). Each gets its own plan with the same Task-6 shape.
- Migrating `packages/extension` to consume `hometown-core` for its clipboard redaction. The extension currently has its own redaction code (per recent commit `646007b`); merging that into `hometown-core` and switching the extension to depend on it is a refactor plan unto itself.
- The HomeTown Proxy package (`packages/proxy`): localhost listener, fail-open path, JSON-lines logging, dashboard at `localhost:8081`, the `init` wizard. These get their own design doc + plan when we reach them.
- The dashboard color-palette decision (amber vs red for warnings) — recorded in the design doc §8 as a deferred open item for the dashboard plan.
