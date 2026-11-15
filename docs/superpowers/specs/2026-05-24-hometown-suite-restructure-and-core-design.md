---
date: 2026-05-24
status: proposed
supersedes: none
related:
  - docs/specs/mvp_features.md
  - docs/specs/clipboard_sanitizer.md  # will be renamed by this change
  - docs/specs/ux_philosophy.md
  - CLAUDE.md
---

# HomeTown Security Suite — Restructure and `hometown-core` Foundation

## 1. Context

HomeTown Security was scoped as a single product: a Chrome MV3 extension with a future Rust daemon (Phase 3+). A sibling product is being added — a Node.js localhost proxy that sanitizes traffic between AI coding agents (Cursor, Claude Desktop, scripted clients) and their upstream model endpoints. Both products share the same trust philosophy (zero-cloud, deterministic, under-detection-preferred) and need the same redaction engine.

This document covers two things:

1. The monorepo restructure to support two product lines under one brand.
2. The Step 1 specification for `packages/hometown-core`, the shared redaction library both products will consume.

Steps 2–4 of the upstream v2.6 plan (proxy, dashboard, init wizard, dogfooding) are **explicitly out of scope** for this design and get their own design docs when we reach them.

## 2. Brand and naming (locked)

| Layer | Name |
|---|---|
| Suite (brand) | **HomeTown Security Suite** |
| Extension component | **HomeTown Clipboard** (renamed from *Clipboard Sanitizer*) |
| CLI proxy component | **HomeTown Proxy** (renamed from *HomeTown Sanitizer*) |
| Shared library | `packages/hometown-core` |
| Internal engine codename | *Vanguard* (unchanged per CLAUDE.md §1) |

Rationale for dropping "Sanitizer" from user-facing names: *Sanitizer* describes the implementation; *Clipboard* and *Proxy* describe the user-facing surface. The implementation detail belongs inside `hometown-core`.

## 3. Monorepo layout (target state)

```
packages/
  hometown-core/   ← NEW. Pure TS. Runtime-agnostic. Both consumers depend on this.
  extension/       ← EXISTING. Chrome MV3 (HomeTown Clipboard surface).
  proxy/           ← NEW. Node.js localhost proxy (HomeTown Proxy surface).
  daemon/          ← EXISTING. Rust, Phase 3+ only. Untouched by this design.
  mobile/          ← EXISTING. Untouched by this design.
```

Dependency arrows:

```
        ┌─────────────────────┐
        │   hometown-core     │  pure TS, no I/O, no Node-only APIs
        └──────────┬──────────┘
                   │
        ┌──────────┴──────────┐
        ▼                     ▼
  ┌───────────┐         ┌───────────┐
  │ extension │         │   proxy   │
  │  (MV3)    │         │  (Node)   │
  └───────────┘         └───────────┘
```

`hometown-core` has zero downstream dependencies on either consumer; consumers never reach into each other.

## 4. Per-package responsibilities and runtime constraints

### 4.1 `packages/hometown-core` — the deterministic redaction engine

**Responsibilities (in scope):**
- Detection logic (regex, Luhn validation, Shannon-entropy heuristics)
- Redaction formatting (strict placeholders: `[REDACTED_AWS_KEY]`, `[REDACTED_STRIPE_KEY]`, etc.)
- Deterministic transformation of an input string to a sanitized string

**Non-responsibilities (out of scope, enforced by API surface):**
- Logging
- Timing / performance instrumentation
- Streaming or chunking
- Configuration loading from files or env vars
- Environment awareness (must not branch on Node vs browser)
- Any form of I/O

**Runtime constraints (hard):**
- Pure TypeScript, ESM only, strict mode
- Runtime-agnostic: **no `fs`, no `process`, no `Buffer`, no `setImmediate`, no Node-only globals**
- Must execute in MV3 service-worker context, Node ≥ 20, and the browser main thread
- No side effects, no shared mutable state — same input always returns same output
- Bundle target: < 200 KB minified, near-zero dependencies (justify any addition per CLAUDE.md §7)

### 4.2 `packages/extension` (HomeTown Clipboard)

**Consumes:** `hometown-core` (for redaction in the clipboard sanitization flow).

**Constraints (unchanged from CLAUDE.md §3, §4, .claude/rules/extension.md):**
- MV3 lifecycle discipline (no in-memory globals, listeners at top-level, rehydrate from storage)
- Permissions limited to `storage`, `tabs`, `webNavigation`, `notifications`, `scripting` (with the documented approvals)
- No outbound network calls
- Clipboard analysis must complete within one animation frame
- Storage only via `chrome.storage.local`

### 4.3 `packages/proxy` (HomeTown Proxy)

**Consumes:** `hometown-core` (for redaction in the request body sanitization flow).

**Constraints (new — these apply ONLY to the proxy, not the extension or `hometown-core`):**
- Node.js ≥ 20, TypeScript strict mode, ESM only
- Binds a **localhost listener** (loopback only — never `0.0.0.0`, never external interface)
- Forwards to a user-configured `TARGET_BASE_URL` — this is a user-routed outbound call, NOT product telemetry
- **No outbound calls that aren't user-initiated request forwarding.** The proxy itself never phones home, never reports usage, never fetches anything.
- Stream passthrough only — must not buffer the full response body to memory
- Sanitizer execution per request must be < 10 ms; on timeout/error/memory pressure, **fail open** (forward the original request unmodified) and emit a `[CRITICAL WARNING: SANITIZER BYPASSED]` line to stderr
- Logging is local-only (`./hometown-sanitizer.log`), JSON-lines, **never logs raw secrets or full payloads**
- Cold start < 100 ms

## 5. CLAUDE.md change plan

The following edits to `CLAUDE.md` are required as part of this change. Listed for the user's review; not yet applied.

| Section | Edit |
|---|---|
| §1 Project Philosophy | Reframe under "HomeTown Security Suite" with two product lines: HomeTown Clipboard (extension) and HomeTown Proxy (CLI). Keep *Vanguard* as the engine codename. |
| §2 System Commands | No changes yet. Proxy build/test commands land with the proxy design doc. |
| §3 Architecture & Runtime Constraints | Split into three explicit subsections: **Extension constraints** (current MV3 rules verbatim), **Core constraints** (runtime-agnostic, no I/O), **Proxy constraints** (localhost listener allowed, stream passthrough, fail-open). |
| §5 Privacy & Data Constraints | Add: proxy logs are JSON-lines, local-only, no raw payloads, no secrets. |
| §7 Dependency Governance | Add: `hometown-core` must have zero or near-zero runtime dependencies. |
| §8 UI Design System | No edit now. Dashboard color palette (amber vs red for warnings) is resolved in the dashboard design doc. |
| §10 STOP CONDITIONS #1 | Refine: "Modifying **system-level** networking (pfctl, netsh, routing tables, OS firewall rules)" — explicitly clarify that **opening a localhost loopback listener is permitted** for the proxy and does not trip this STOP. |
| Throughout | Replace user-facing references to "Clipboard Sanitizer" with "HomeTown Clipboard" (engine remains "the sanitizer" in implementation discussion). |

## 6. `packages/hometown-core` Step 1 specification

Transcribed from the v2.6 product spec, with the runtime-agnostic constraint and responsibility boundaries applied.

### 6.1 Public API

```ts
export function sanitize(text: string, options?: { strict?: boolean }): string;
```

Pure function. No state mutations. No side effects. No callbacks. No I/O.

### 6.2 Detection patterns — canonical source

**`docs/specs/detection_patterns.md` is the single source of truth for every regex, weight, provenance note, and false-positive case.** Per its own contract, no other spec file may define patterns. This design doc does NOT enumerate detections, and `hometown-core` MUST NOT define independent pattern logic anywhere in its source tree (see §6.8 Hard Rule 2).

`hometown-core` consumes that canonical list. Initial Phase A coverage already documented there: Anthropic, OpenAI (legacy + project), OpenRouter, AWS access keys + secret-key proximity heuristic, GitHub PAT/OAuth, Stripe (live, with the explicit `sk_test_` zero-weight exclusion), Google API keys, Slack tokens — plus the crypto and DB-URI families from commit `646007b`.

The v2.6 paste called for AWS, Stripe, GitHub, OpenAI, SSN, credit cards (Luhn-validated), and DB URIs. Where the canonical spec already covers a category, the canonical spec wins. Where the v2.6 paste added a category not yet in `detection_patterns.md` (SSN with format validation; credit cards with mandatory Luhn check), those are **proposed additions to `detection_patterns.md`** and must be added there before `hometown-core` implements them — not defined inline here.

**Enforcement mechanism for V1 (Option A):** TypeScript cannot import a markdown file. Patterns are re-implemented in TypeScript inside `hometown-core` from the canonical spec, and every file containing pattern logic carries a fixed header comment:

```ts
// Source of truth: docs/specs/detection_patterns.md
// Patterns in this file are derived from that spec. Do not modify here without
// updating the spec first, and do not add patterns that are not in the spec.
```

A repo-wide lint or grep check (defined in the implementation plan) can verify the header is present on every file that defines patterns, and that no pattern-defining files exist outside `packages/hometown-core/src/patterns/`.

**Deferred for V2 / explicitly not for V1 (Option B):** generating TypeScript from the markdown at build time. Adds build complexity, a markdown parser dependency, and a layer of debugging surface. Re-evaluate only if drift becomes a measurable problem.

### 6.3 Behavioral contract (independent of which patterns are loaded)

These rules govern *how* detections behave, not which patterns exist:

- **Luhn required for credit cards:** any pattern marked as a credit-card type must pass a Luhn checksum to be redacted. Regex match without Luhn → no redaction.
- **Stripe test keys never redacted:** `sk_test_…` has weight 0 in `detection_patterns.md` and `hometown-core` honors that — never substitutes a placeholder for documented test keys.
- **Strict-mode high-entropy gate** (`options.strict === true` only): a candidate token must pass ALL of:
  - Length ≥ 20 characters
  - Not a valid UUID (any version)
  - Not a clean Base64 string of a known-benign shape
  - Not a pure hex string (e.g., git SHAs, hash digests)
  - Shannon entropy ≥ 4.0 bits/char
  - Mixed character set (≥ 2 of: lowercase, uppercase, digit, symbol)
- **Bias toward under-detection:** when in doubt, do not redact. This is the same rule as CLAUDE.md §9 and `non_goals.md`.

### 6.4 Placeholder format

Strict, fixed strings — no per-match suffixes, no truncation hints, no character counts (those leak entropy). The canonical placeholder strings live in `hometown-core` as exported constants so consumers (and tests) never hard-code them:

- `[REDACTED_AWS_KEY]`, `[REDACTED_AWS_SECRET]`
- `[REDACTED_STRIPE_KEY]`
- `[REDACTED_GITHUB_TOKEN]`
- `[REDACTED_OPENAI_KEY]`, `[REDACTED_ANTHROPIC_KEY]`, `[REDACTED_OPENROUTER_KEY]`
- `[REDACTED_GOOGLE_API_KEY]`, `[REDACTED_SLACK_TOKEN]`
- `[REDACTED_SSN]`
- `[REDACTED_CREDIT_CARD]`
- `[REDACTED_DB_URI]`
- `[REDACTED_SECRET]` (high-entropy / strict-mode catch-all)
- `[REDACTED_NPM_TOKEN]`, `[REDACTED_PYPI_TOKEN]`, `[REDACTED_SENDGRID_KEY]`, `[REDACTED_TWILIO_KEY]`, `[REDACTED_SQUARE_TOKEN]`, `[REDACTED_NEW_RELIC_KEY]` *(added 2026-11-15, pattern-port plan)*
- `[REDACTED_PRIVATE_KEY]`, `[REDACTED_JWT]`, `[REDACTED_EMAIL_LIST]`, `[REDACTED_ROUTING_NUMBER]` *(added 2026-11-15, pattern-port plan)*

If `detection_patterns.md` adds a category, this list is updated in lock-step.

### 6.5 Performance budget

- ≤ 30 ms for a 50,000-character input on a baseline laptop (M1 / Ryzen 5000-class)
- No single synchronous loop > 5 ms
- < 10 MB resident memory overhead per call
- Benchmark target wired to `pnpm bench` in the package

### 6.6 Testing

- Vitest, ≥ 90 % statement coverage
- One true-positive case per category enumerated in `detection_patterns.md` (drift detector: if a new pattern lands there with no test in `hometown-core`, coverage falls and CI fails)
- One negative-case test per `Negative:` entry already listed in `detection_patterns.md` (so the FP guards are executable, not just documentation)
- False-positive guards across categories: UUIDs (all versions), git SHAs, lorem-ipsum-with-numbers, the well-known Stripe / AWS / GitHub *test* keys from each vendor's documentation, benign Base64 (PNG headers, JWT-shaped payloads with public claims), and the documented `sk_test_` Stripe exclusion
- Determinism check: same input → identical output across 1,000 repeated calls
- Performance assertion in tests (not just bench): 50 KB input must complete in < 50 ms in CI

### 6.7 Package metadata

- Name: `@hometown-security/hometown-core`
- Type: `module` (ESM)
- Build: **`tsc` with `--declaration`** — emits ESM JS and `.d.ts` only. **No bundler at the library level** (see §6.8 Hard Rule 1). Consumers (extension via Vite/`@crxjs/vite-plugin`, proxy via its own future bundler) tree-shake and bundle. This keeps `hometown-core` to zero build dependencies beyond TypeScript itself and aligns with CLAUDE.md §7. Rejected alternative: `tsup` would add a bundler that no other package in the monorepo currently uses; bundling at the library level is wasted work since both consumers re-bundle anyway.
- Reference `tsconfig.json` shape (implementation plan finalizes the exact set):
  ```json
  {
    "compilerOptions": {
      "declaration": true,
      "outDir": "dist",
      "module": "ESNext",
      "target": "ES2020",
      "moduleResolution": "Bundler",
      "strict": true
    }
  }
  ```
- Test runner: `vitest` (matches the extension package; only addition for this design)
- Exports: only the `sanitize` function and the named placeholder constants (so consumers don't hard-code strings); `package.json` `exports` field locks the public surface
- `pnpm-workspace.yaml`: add `packages/hometown-core` to the workspace globs
- Top-level `package.json` scripts: existing `pnpm -r --if-present <script>` chain picks up the new package automatically — no root-level changes needed

### 6.8 Hard rules (do not "optimize" these away)

These are durable invariants for `hometown-core`. Future contributors — human or agent — will be tempted to soften them in the name of convenience. They must not.

**Hard Rule 1 — No bundling inside `hometown-core`.**
`hometown-core` is compiled with `tsc` only. It must not include a bundler (`tsup`, `esbuild`, `rollup`, `vite` library mode, `webpack`, or anything similar) and must not perform any runtime-specific build logic. Consumers handle their own bundling and runtime concerns. Reintroducing a bundler here is a regression even if it appears to improve build output.
*Enforcement:* `packages/hometown-core/package.json` must not list any bundler in `dependencies` or `devDependencies` (`tsup`, `esbuild`, `rollup`, `vite`, `webpack`, `parcel`, `swc/core`, etc.). A repo-wide check (defined in the implementation plan) verifies this and fails CI on violation.

**Hard Rule 2 — All detection patterns live in `docs/specs/detection_patterns.md`.**
`hometown-core` must implement detection patterns based exclusively on that spec. No detection patterns may be defined, duplicated, or modified in any other file. Every file in `hometown-core` that contains pattern logic carries the source-of-truth header comment defined in §6.2. Adding a new pattern requires a `detection_patterns.md` edit first; `hometown-core` follows.

**Hard Rule 3 — Runtime-agnostic.**
`hometown-core` must not import or reference Node-only APIs (`fs`, `process`, `Buffer`, `setImmediate`, `os`, `path`, `child_process`, etc.) or browser-only APIs (`window`, `document`, `chrome.*`, `navigator.*`). It must not branch on `typeof window` or any environment-detection trick. The same compiled output runs in MV3 service workers, Node ≥ 20, and the browser main thread.

**Hard Rule 4 — Pure and deterministic.**
`sanitize(text, options?)` is a pure function. No mutation of inputs or shared state. Same input always produces identical output across any number of calls. No I/O, no logging, no timing, no telemetry, no callbacks.

Violating any of these is a design regression, not a code-review nit.

## 7. Rename blast radius (informational)

The rename `Clipboard Sanitizer → HomeTown Clipboard` will touch these existing files:

| Path | Type | Notes |
|---|---|---|
| `docs/specs/clipboard_sanitizer.md` | spec | rename file to `docs/specs/hometown_clipboard.md` + content update |
| `docs/specs/data_models.md` | spec | reference update |
| `docs/specs/ux_philosophy.md` | spec | reference update |
| `docs/specs/mvp_features.md` | spec | reference update |
| `packages/extension/src/content.ts` | code | string / comment update |
| `packages/extension/src/content-modal.ts` | code | string / comment update |
| `packages/extension/src/heuristics/preview.ts` | code | string / comment update |
| `packages/extension/README.md` | doc | reference update |
| `packages/extension/tests/e2e/specs/real-paste.spec.ts` | test | test name update |
| `packages/extension/tests/e2e/fixtures/extension-fixture.ts` | test | reference update |
| `README.md` (root) | doc | reference update |
| `CLAUDE.md` | governance | per §5 above |

`Vanguard` (engine codename) is **not** renamed — it's referenced in `CLAUDE.md`, root `README.md`, and two archived docs, all correctly per §1.

## 8. Out of scope (deferred to future design docs)

- **HomeTown Proxy implementation** (the localhost listener, request/response pipeline, the 10 ms timeout enforcement mechanism, fail-open path, JSON-lines logging schema)
- **HomeTown Proxy dashboard** at `localhost:8081`
  - Open issue for the dashboard design: the v2.6 spec calls for "red for warnings", which conflicts with CLAUDE.md §8 (lime green reserved for verified security states) and §9 (non-alarmist UX). Resolution noted in advance: **use amber/yellow** for warnings; reserve red for catastrophic states only if at all.
- **`hometown-proxy init` wizard** (Cursor / Claude Desktop / scripted-client config detection and env-var emission)
- **Dogfooding plan** (routing HomeTown's own AI coding traffic through the proxy)

## 9. Open items

None blocking. Naming committed, color palette resolution deferred, rename churn accepted as intentional.

## 10. Acceptance checklist for this design's implementation

- [ ] CLAUDE.md edits applied per §5
- [ ] `packages/hometown-core` scaffolded with the API in §6.1
- [ ] All 11 rename targets in §7 updated; spec file renamed; no remaining "Clipboard Sanitizer" references
- [ ] `pnpm-workspace.yaml` includes `packages/hometown-core`
- [ ] `pnpm verify` green
- [ ] Single commit (or atomic series) so the rename + scaffold lands as one reviewable unit
