# HomeTown Security

Zero-cloud, edge-first, deterministic browser security.

> **Codename:** Vanguard (internal engine)

## Status
- ✅ Phase 1 — monorepo scaffold + spec system
- ✅ Phase 2 — extension MVP (Session Anchor + HomeTown Clipboard + Popup UI)
- ✅ hometown-core — shared redaction engine: 25 patterns (24 default + 1 strict-only) covering 23 categories
- ✅ Extension redacts via hometown-core with category placeholders (step 2)
- ⏳ Step 3: a `detect()` API in core, so extension detection stops duplicating patterns (needs a design doc)
- ⏳ HomeTown Proxy (planned)
- ⏳ Phase 3 — Rust daemon (gated by founder approval)

## Verification (2026-11-15)
- Extension: 201 unit tests + 22 Playwright e2e tests
- hometown-core: 906 tests (per-pattern, pairwise idempotency, labeled corpus, hard-rule invariants, 50 KB performance)
- Bundle: ~31 KB of JS across background, content (18.3 KB, including core), content-anchor, popup
- Manifest permissions: `storage`, `tabs`, `webNavigation`, `notifications`, `scripting`; `optional_host_permissions: ['https://*/*']` is a capability declaration only, granted per host by the user (CLAUDE.md §10)
- Content scripts scoped to canonical domain lists plus user-added watched hosts
- Verify: `pnpm verify && pnpm build`

## Structure
```
CLAUDE.md                 — behavioral governance contract
.claude/rules/            — auto-enforcement guardrails
docs/specs/               — feature + testing specifications (source of truth)
docs/archive/             — decision history
packages/
  extension/              — Chrome MV3 extension (TypeScript + Vite)
  hometown-core/          — shared deterministic redaction engine (TypeScript, tsc only)
  daemon/                 — Rust native daemon (Phase 3+)
  mobile/                 — reserved (Phase 4+)
```

## Start here
1. [CLAUDE.md](./CLAUDE.md) — governance + hard constraints
2. [docs/specs/mvp_features.md](./docs/specs/mvp_features.md) — what we're building
3. [docs/specs/threat_model.md](./docs/specs/threat_model.md) — what we defend against
4. [docs/specs/non_goals.md](./docs/specs/non_goals.md) — what we are NOT building

## Commands
- `pnpm install` — bootstrap workspace
- `pnpm verify` — typecheck + lint + test
- `pnpm dev` — run extension dev server (Phase 2+)
- `pnpm build` — build all packages
