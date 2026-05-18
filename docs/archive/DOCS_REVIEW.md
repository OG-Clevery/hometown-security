# HomeTown Security — Spec System Review Proposal

**For:** CEO + CTO review
**Author:** Claude Code (engineering assistant)
**Date:** 2026-05-18
**Status:** DRAFT — awaiting founder sign-off before any repo changes

---

## TL;DR

The current spec plan (CLAUDE.md + `docs/specs/` + `.claude/rules/` + hardened TDD spec files) is structurally sound. Before we scaffold the repo, I'm recommending **four new spec files** and **targeted edits to four existing ones** to close gaps that will cost us real engineering time (or worse, ship a broken security product) if we ignore them.

Nothing here is a rewrite — it's surgical additions and tightening. None of it changes the product direction. All of it makes the AI implementation phase deterministic and reviewable.

**Decision asked of founders:** approve, reject, or modify each of the 17 items in §3 below (A1–A4 new files, B1–B4 edits, C1–C2 housekeeping, D1–D3 second-opinion input). Once approved, I'll generate the full doc tree in one pass.

---

## 1. Why this review exists

The product is a deterministic, local-only security tool. For products like this, ambiguity in the spec is the #1 cause of:

- False positives (clipboard sieve nags users on benign pastes → uninstalls)
- Missed real threats (heuristic regex misses a key format → security failure)
- Scope creep (no "non-goals" doc → the codebase grows into a DLP/SIEM hybrid)
- Rework (no schema migration plan → painful version bumps later)

The current spec set covers *architecture* well but leaves *security substance* and *operational discipline* loosely defined. This review proposes closing those gaps now, while it costs hours instead of weeks.

---

## 2. Summary of current plan (for reference)

```
CLAUDE.md                          # root governance, behavioral contract
docs/specs/
  mvp_features.md                  # top-level feature map
  session_anchor.md                # fingerprint spec
  clipboard_sieve.md               # paste interception spec
  heuristics.md                    # scoring + sanitization
  architecture.md                  # MV3 lifecycle, separation
  data_models.md                   # storage schemas
  testing_heuristics.md            # TDD spec (hardened: Vitest, pnpm test)
  testing_fingerprints.md          # TDD spec (hardened)
  testing_sanitization.md          # TDD spec (hardened)
.claude/rules/
  extension.md                     # MV3 auto-guardrails
  daemon.md                        # Rust auto-guardrails
```

This is the baseline. Everything below is *additions and edits* to this baseline.

---

## 3. Proposed changes — decision required per item

> **How to use this section:** Each item has a recommendation, a rationale, and (where useful) sample content. Mark each one **Approve / Reject / Modify** in your review pass.

### A. NEW FILES

#### A1. `docs/specs/threat_model.md` — **STRONGLY RECOMMENDED**

**Why it matters:** This is a security product. Without a written threat model, we have no way to prove the heuristics and fingerprinting actually defend against real attacks vs. theatrical ones. It's also the doc auditors, enterprise buyers, and the Chrome Web Store reviewer will ask for.

**Proposed structure:**

```markdown
# Threat Model

## Defended Threats
- T1: User accidentally pastes secrets/PII into a public LLM
- T2: Stolen session cookies replayed from a different device
- T3: Bulk PII (email lists, customer data) leaked to AI tools
- T4: Phishing-induced session hijack on financial domains

## Undefended Threats (explicit non-goals)
- N1: Malware already running on the user's machine (out of scope — we are not an EDR)
- N2: Browser zero-days
- N3: Network-level MITM (TLS handles this)
- N4: Insider threats with legitimate credentials

## Trust Boundaries
- Trusted: user's local machine, Web Crypto primitives, chrome.storage.local
- Semi-trusted: the browser runtime itself (we tolerate suspension but not compromise)
- Untrusted: every external network, every webpage DOM, the clipboard contents themselves

## Attacker Capabilities Assumed
- Can read pages user visits (no malware assumed)
- Can attempt to spoof fingerprint signals via DevTools / overrides
- Cannot modify the extension code post-install (Chrome handles integrity)
```

**Status:** ☐ Approve  ☐ Reject  ☐ Modify

---

#### A2. `docs/specs/non_goals.md` — **STRONGLY RECOMMENDED**

**Why it matters:** Scope-creep guard. Without this, every feature request becomes "well, we already detect secrets, why not also do X?" and the codebase bloats. AI assistants are especially prone to adding "helpful" scope.

**Proposed content:**

```markdown
# Non-Goals (Explicit Scope Exclusions)

HomeTown Security is NOT and will not become:

- A password manager
- A DLP (Data Loss Prevention) suite
- A SIEM or logging platform
- An EDR / endpoint protection agent
- A VPN or network firewall
- An identity provider
- A vulnerability scanner
- A compliance-reporting tool (HIPAA/SOC2/etc. dashboards)
- A team-admin / multi-tenant management product (MVP is single-user)

Requests for any of the above must be rejected at the spec level, not the
code level. If a real user need maps to one of these categories, the answer
is "use a dedicated tool alongside HomeTown Security," not "add it here."
```

**Status:** ☐ Approve  ☐ Reject  ☐ Modify

---

#### A3. `docs/specs/detection_patterns.md` — **CRITICAL**

**Why it matters:** Current `heuristics.md` says "API keys (sk-\*) → +5" — that's not a regex, it's a wish. Real-world secret formats are diverse. Without canonical patterns, Claude will invent regexes that are either too loose (false positives) or too tight (miss real keys). This is the doc that gets updated most often as new key formats emerge.

**Proposed structure (excerpt):**

```markdown
# Detection Patterns

Each entry MUST include: pattern, weight, provenance, known false-positive cases.

## API Keys

### Anthropic
- Pattern: `sk-ant-[a-zA-Z0-9_-]{90,}`
- Weight: +5
- Provenance: Anthropic API key format (public docs)
- FP risk: low (sk-ant- prefix is distinctive)

### OpenAI (legacy)
- Pattern: `sk-[a-zA-Z0-9]{48}`
- Weight: +5
- FP risk: medium — must NOT match `sk-ant-`, `sk-proj-`, `sk-or-`, etc.
  Implement as negative lookbehind or order-sensitive matching.

### OpenAI (project keys)
- Pattern: `sk-proj-[a-zA-Z0-9_-]{20,}`
- Weight: +5

### AWS Access Key ID
- Pattern: `AKIA[0-9A-Z]{16}`
- Weight: +5

### AWS Secret (heuristic, lower confidence)
- Pattern: `[a-zA-Z0-9/+=]{40}` near the word "aws" or after AKIA pattern
- Weight: +3 (lower because high FP risk)

### GitHub PAT
- Pattern: `gh[pousr]_[a-zA-Z0-9]{36,}`
- Weight: +5

### Stripe Live
- Pattern: `sk_live_[a-zA-Z0-9]{24,}`
- Weight: +5

### Stripe Test (DO NOT score)
- Pattern: `sk_test_[a-zA-Z0-9]{24,}`
- Weight: 0  ← explicitly excluded; test keys are safe to paste

### Generic JWT
- Pattern: `eyJ[a-zA-Z0-9_-]+\.eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+`
- Weight: +3

## PII

### Email list (bulk)
- Pattern: 5+ matches of `[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-z]{2,}` within paste
- Weight: +3

### US SSN
- Pattern: `\b\d{3}-\d{2}-\d{4}\b`
- Weight: +5
- FP risk: medium — phone numbers in some formats. Require word boundaries.

### Credit Card (Luhn-validated)
- Pattern: 13–19 digit run + Luhn check
- Weight: +5

### US Routing Number
- Pattern: `\b\d{9}\b` near words "routing", "ABA", "wire"
- Weight: +5

## False-Positive Budget
- Target: <1 in 500 pastes triggers modal on benign content
- Measurement: corpus of 1000 benign pastes from real dev workflows (see test fixtures)
```

**Status:** ☐ Approve  ☐ Reject  ☐ Modify

---

#### A4. `docs/specs/ci_and_release.md` — **RECOMMENDED**

**Why it matters:** Hardened TDD specs say `pnpm test` is mandatory, but never specify *when* it runs. Without CI, "tests are mandatory" decays to "tests exist somewhere." Also covers Chrome Web Store release process, which has its own constraints.

**Proposed structure:**

```markdown
# CI & Release

## Local gates (pre-commit, via simple npm script — no husky bloat)
- pnpm typecheck (tsc --noEmit, strict)
- pnpm lint (eslint, zero warnings allowed)
- pnpm test (Vitest, 100% pass)

## CI gates (GitHub Actions)
- Run on: every PR, every push to main
- Required to merge: typecheck + lint + test all green
- Bundle size check: extension build must stay under [TBD] KB

## Release process (Chrome Web Store)
- Manual version bump in manifest.json + package.json (matched)
- Tag: v0.1.0 format
- Artifact: built /dist zipped, signed via CWS publisher account
- No auto-release initially; release notes written by hand

## Coverage policy
- No coverage threshold required (per CLAUDE.md anti-bloat principle)
- BUT: every regex in detection_patterns.md must have at least one positive
  and one negative test case in the heuristics test suite.
```

**Status:** ☐ Approve  ☐ Reject  ☐ Modify

---

### B. EDITS TO EXISTING SPEC FILES

#### B1. `docs/specs/session_anchor.md` — add **Decision Logic** section

**Why:** Current spec defines fingerprint generation + comparison, but never says what happens when an anomaly is detected. That *is* the actual product behavior. Without it, Claude will invent something or do nothing.

**Proposed addition:**

```markdown
## Decision Logic (on protected-domain navigation)

1. Compute current fingerprint
2. Load stored fingerprint from chrome.storage.local
3. Compare:
   - If no stored fingerprint → store current, no warning (first run)
   - If stable signals match + semi-stable within threshold → silent pass
   - If stable signals match + semi-stable outside threshold → log only, no UI
   - If stable signals differ → show "Unexpected device profile" modal:
     - [ Continue ] (default, also re-anchors fingerprint)
     - [ Re-verify on trusted device first ] (user-initiated lockdown)

We NEVER block navigation. UX trust > aggressive enforcement (per CLAUDE.md §11).
```

**Status:** ☐ Approve  ☐ Reject  ☐ Modify

---

#### B2. `docs/specs/clipboard_sieve.md` + `mvp_features.md` — consolidate **protected domains** into one source

**Why:** Protected/AI domains currently appear in 3 files with slightly different sets. Drift is inevitable. Pick one canonical home.

**Proposed:** Move all domain lists to `data_models.md` (under the Config Model section) as defaults. Other docs reference it by name only ("AI domains" / "protected domains") and link to data_models.md.

**Status:** ☐ Approve  ☐ Reject  ☐ Modify

---

#### B3. `docs/specs/data_models.md` — add **Migration Strategy** section

**Why:** `schemaVersion` is mandated everywhere but the migration flow is undefined.

**Proposed addition:**

```markdown
## Migration Strategy

- On extension startup, background.ts reads schemaVersion from each stored object
- If version < current:
  - Run forward migration function (registered per object type)
  - Write migrated object back atomically
  - Migration functions must be pure + idempotent
- If version > current (downgrade scenario, rare):
  - Wipe object, regenerate from scratch (don't try to downgrade)
- Migration functions live in: packages/extension/src/storage/migrations/
- Each migration is its own file: v1_to_v2.ts, v2_to_v3.ts, etc.
- Tests: every migration has a unit test with frozen v(n-1) input → expected v(n) output
```

**Status:** ☐ Approve  ☐ Reject  ☐ Modify

---

#### B4. TDD specs (`testing_heuristics.md`, `testing_fingerprints.md`, `testing_sanitization.md`) — expand test cases

**Why:** 3 cases per engine is enough to prove the happy path. It is not enough to prove a security product.

**Proposed additions per file:**

**`testing_heuristics.md` — add:**
- Negative case: paragraph with `sk-something-not-a-key` (random "sk-" prefix in normal text) → score 0
- Edge case: unicode-encoded API key → still detected
- Edge case: 100KB paste → completes within one animation frame budget
- Edge case: key inside markdown code fence → still detected
- Negative case: Stripe test key `sk_test_...` → score 0 (explicit per detection_patterns.md)

**`testing_fingerprints.md` — add:**
- Spoof case: user opens DevTools and overrides `navigator.platform` → detected as anomaly
- Boundary case: similarity score exactly at threshold → consistent decision (no flapping)
- First-run case: no stored fingerprint → returns "first run", not "anomaly"

**`testing_sanitization.md` — add:**
- Idempotency under repeated application (already in spec, keep)
- Mixed content: paragraph with key + email list + plain text → all three redacted, plain text preserved exactly
- Edge case: key at start of string, end of string, mid-word boundary
- Unicode: key inside non-ASCII surrounding text → redacted without corrupting surrounding chars

**Status:** ☐ Approve  ☐ Reject  ☐ Modify

---

### C. NAMING / HOUSEKEEPING

#### C1. Pick one canonical product name

**Why:** "HomeTown Security" / "Vanguard" / "Vanguard Perimeter" all appear in source material. Inconsistent naming makes specs, marketing, and code drift apart.

**Proposed:** Pick one. My recommendation: **"HomeTown Security"** as the product/company name (matches repo, matches business framing), with **"Vanguard"** as the optional internal codename for the engine. Founders' call.

**Status:** ☐ Approve  ☐ Reject  ☐ Modify

---

#### C2. Add a top-of-CLAUDE.md "How to read this repo" paragraph

**Why:** Future you, future contributors, future AI sessions all benefit from a 5-line orientation block at the top of CLAUDE.md pointing at the spec index.

**Proposed:**

```markdown
> **New here?** Read in this order:
> 1. This file (governance + hard rules)
> 2. docs/specs/mvp_features.md (what we're building)
> 3. docs/specs/threat_model.md (what we're defending against)
> 4. docs/specs/non_goals.md (what we are NOT building)
> 5. Feature-specific specs as needed
```

**Status:** ☐ Approve  ☐ Reject  ☐ Modify

---

### D. SECOND-OPINION REVIEW INPUT (added after initial draft)

> Source: third-party review of this proposal. Items below are largely aligned with §3.A–C above; these three are net-new contributions worth a decision.

#### D1. Replace the verbose 500-line `HomeTown Security.md` content with a concise ~80-line CLAUDE.md — **STRONGLY RECOMMENDED**

**Why it matters:** CLAUDE.md is loaded into the AI context every session. The original 500-line version contains a lot of detail (UI typography, exhaustive runtime constraints, full testability prose) that belongs in feature specs, not in the governance contract. A tight 10-section CLAUDE.md is easier to enforce and harder for the model to skim past.

**Proposed CLAUDE.md outline (10 sections):**
1. Project Philosophy & Core Stack
2. System Commands
3. Architecture & Runtime Constraints
4. MV3 Lifecycle Discipline
5. Privacy & Data Constraints
6. Coding Standards (TypeScript + Rust)
7. Dependency Governance
8. UI Design System
9. Failure Philosophy
10. Human Approval (Stop Conditions)

Plus the orientation block from C2 at the top.

The verbose original (`HomeTown Security.md`) gets archived to `docs/archive/` as historical reference rather than deleted.

**Status:** ☐ Approve  ☐ Reject  ☐ Modify

---

#### D2. Adopt concise drafts of `.claude/rules/extension.md` and `.claude/rules/daemon.md` — **RECOMMENDED**

**Why it matters:** Rule files are auto-enforcement guardrails. They should be punchy and rule-shaped, not prose. The drafts below match that profile.

**`.claude/rules/extension.md` (proposed):**
```markdown
# Extension Rules — HomeTown Security

- Must follow Manifest V3 constraints strictly
- Only allowed permissions: storage, tabs, webNavigation
- No additional permissions without explicit approval

## Performance
- No polling loops
- No persistent background execution
- All logic must be event-driven

## Clipboard Handling
- Only trigger on approved AI domains
- No global paste interception
- Must remain non-blocking

## Storage
- All objects must include schemaVersion
- No raw clipboard storage ever
```

**`.claude/rules/daemon.md` (proposed):**
```markdown
# Daemon Rules — HomeTown Security

- Not active until Phase 3

## Constraints
- No filesystem modification scripts without approval
- No network routing or firewall changes without approval
- All system calls must be explicit and safe

## Rust Standards
- No unwrap() / expect()
- Use Result propagation
- Ensure safe cleanup of resources
```

**Status:** ☐ Approve  ☐ Reject  ☐ Modify

---

#### D3. Archive `DOCS_REVIEW.md` to `docs/archive/` after sign-off (don't delete) — **RECOMMENDED**

**Why it matters:** This doc captures the decision trail — which gaps were flagged, what was approved/rejected, and why. That's useful for new contributors, future audits, or when someone asks "why don't we have X?" six months from now. Archiving preserves it without cluttering the active spec set.

**Proposed:** After all decisions in this doc are marked, move it to `docs/archive/DOCS_REVIEW.md`. Also archive the original verbose `HomeTown Security.md` to `docs/archive/HomeTown_Security_original_prompt.md` (per D1).

**Status:** ☐ Approve  ☐ Reject  ☐ Modify

---

## 4. Proposed final doc inventory (if all approved)

```
CLAUDE.md                                          # concise governance (D1) + orientation block (C2)
docs/specs/
  mvp_features.md
  threat_model.md                                  # NEW (A1)
  non_goals.md                                     # NEW (A2)
  session_anchor.md                                # edited (B1)
  clipboard_sieve.md                               # edited (B2 — domains moved out)
  heuristics.md                                    # references detection_patterns.md
  detection_patterns.md                            # NEW (A3) — canonical regex source
  architecture.md
  data_models.md                                   # edited (B2, B3 — domains + migrations)
  ci_and_release.md                                # NEW (A4)
  testing_heuristics.md                            # expanded (B4)
  testing_fingerprints.md                          # expanded (B4)
  testing_sanitization.md                          # expanded (B4)
docs/archive/                                      # NEW (D3) — historical reference
  DOCS_REVIEW.md                                   # moved here after sign-off
  HomeTown_Security_original_prompt.md             # the original verbose 500-line source
.claude/rules/
  extension.md                                     # concise rule-shaped (D2)
  daemon.md                                        # concise rule-shaped (D2)
```

Net change: **+4 files, ~5 files edited, 2 files archived**, no deletions.

---

## 5. Open questions for founders

These are smaller decisions that don't need a full spec but should be answered before scaffolding:

1. **Canonical name?** HomeTown Security / Vanguard / both (product + codename)?
2. **Browser support scope?** Chrome MV3 only, or also Edge/Brave (MV3-compatible) and Firefox (MV3 with API differences)?
3. **Pricing model assumption for spec purposes?** Freemium with paid tier? One-time? Open-source core + paid daemon? This affects whether the extension needs any license/entitlement plumbing in MVP.
4. **Telemetry stance — literally zero, or zero-by-default with opt-in crash reporting?** CLAUDE.md currently says zero. Worth a conscious decision rather than a default.
5. **License?** MIT / Apache 2.0 / proprietary / source-available? Affects every file header.
6. **Who owns the Chrome Web Store publisher account?** Affects A4 release spec.

---

## 6. What happens after approval

Once founders mark up this doc:

1. I incorporate their decisions (approve/reject/modify) into the spec set
2. I generate the full doc tree in one atomic pass:
   - Concise CLAUDE.md (if D1 approved) or verbose version (if D1 rejected)
   - All 13 files in `docs/specs/`
   - Both rule files in `.claude/rules/`
3. Create `docs/archive/` and move:
   - `DOCS_REVIEW.md` → `docs/archive/DOCS_REVIEW.md`
   - `HomeTown Security.md` → `docs/archive/HomeTown_Security_original_prompt.md`
4. We're cleared to start Phase 1 (monorepo scaffolding) per the original prompt sequence

No code is written until specs are signed off.

---

*End of review.*
