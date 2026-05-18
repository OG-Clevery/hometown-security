# HomeTown Security

Zero-cloud, edge-first, deterministic browser security.

> **Codename:** Vanguard (internal engine)

## Status
- ✅ Phase 1 — monorepo scaffold + spec system (current)
- ⏳ Phase 2 — extension MVP (Session Anchor + Clipboard Sieve + Popup UI)
- ⏳ Phase 3 — Rust daemon (gated by founder approval)

## Structure
```
CLAUDE.md                 — behavioral governance contract
.claude/rules/            — auto-enforcement guardrails
docs/specs/               — feature + testing specifications (source of truth)
docs/archive/             — decision history
packages/
  extension/              — Chrome MV3 extension (TypeScript + Vite)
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
