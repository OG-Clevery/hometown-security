# HomeTown Security — Behavioral Governance

> **New here? Read in this order:**
> 1. This file (governance + hard constraints)
> 2. docs/specs/mvp_features.md (what we're building)
> 3. docs/specs/threat_model.md (what we're defending against)
> 4. docs/specs/non_goals.md (what we are NOT building)
> 5. Feature-specific specs as needed

---

## 1. Project Philosophy & Core Stack
- **Suite:** HomeTown Security Suite — a zero-cloud, edge-first, zero-surveillance security layer with two product lines:
  - **HomeTown Clipboard** — Chrome MV3 extension for clipboard sanitization on AI-domain pastes (previously codenamed "Clipboard Sanitizer")
  - **HomeTown Proxy** — Node.js localhost proxy for sanitizing AI-agent traffic (CLI; not yet implemented, see `docs/superpowers/specs/2026-05-24-hometown-suite-restructure-and-core-design.md`)
- **Internal engine codename:** Vanguard (engine codename only — never user-facing)
- **Tech Stack:** pnpm monorepo, Chrome MV3 Extension (TypeScript + Vite), Node.js CLI proxy (TypeScript, planned), Rust daemon (Phase 3+ only), shared TypeScript redaction library (`packages/hometown-core`)
- **Privacy Contract:** No telemetry, no product-initiated outbound network calls, no remote inference — 100% local execution. (The proxy forwards user-initiated requests to a user-configured upstream; that is user-routed traffic, not telemetry.)

---

## 2. System Commands
- Build monorepo: `pnpm build`
- Run extension dev: `cd packages/extension && pnpm dev`
- Build daemon: `cd packages/daemon && cargo build`
- Lint + format: `pnpm lint && cargo fmt`
- Run unit tests: `pnpm test`
- Run E2E tests (Playwright): `pnpm test:e2e` (auto-builds the extension first)
- Verify (typecheck + lint + unit + E2E): `pnpm verify`

---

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
- Listener bound to **loopback only** (never `0.0.0.0`, never external interface). Permitted port range: **1024–65535** (unprivileged ports only — never bind to privileged ports)
- Event-driven request handling; no polling loops
- Forwards to user-configured upstream URL — user-routed, not telemetry
- Stream passthrough; no full-body buffering
- Per-request sanitization budget < 10 ms; on timeout/error/memory pressure, **fail open** and emit a `[CRITICAL WARNING: SANITIZER BYPASSED]` line to stderr
- Local-only JSON-lines logging; never logs raw secrets or full payloads

---

## 4. MV3 Lifecycle Discipline
- Background logic must tolerate service worker suspension
- No reliance on in-memory globals for critical state
- Persist state via `chrome.storage.local`
- All listeners must register at top-level script scope

---

## 5. Privacy & Data Constraints
- No persistent behavioral logging (extension/core only — no clipboard events, no user-behavior traces)
- Diagnostics must be ephemeral and session-scoped
- Clipboard data must never be stored to disk
- Prefer transient in-memory processing
- HomeTown Proxy logs are local-only JSON-lines (`./hometown-sanitizer.log`); never raw payloads, never secrets

---

## 6. Coding Standards

### TypeScript
- Strict mode required
- No implicit `any`
- ES modules only
- Prefer small deterministic utilities

### Rust
- No `unwrap()` / `expect()` in production code
- Explicit `Result`-based error handling
- Safe resource cleanup required

---

## 7. Dependency Governance
- Prefer zero-dependency implementations
- All dependencies require clear justification
- No large frameworks for simple logic
- Human approval required for bundle-impacting additions
- `packages/hometown-core` must have zero or near-zero runtime dependencies and must NOT include any bundler in its `dependencies` or `devDependencies` (enforced by `package-invariants.test.ts`)

---

## 8. UI Design System
- Dark mode default (Obsidian Black)
- Blue accents, silver dividers
- White typography (Satoshi / Cabinet Grotesk / system sans-serif fallback)
- Lime green ONLY for verified security states
- UX must be calm, minimal, non-alarmist
- See [docs/specs/ux_philosophy.md](./docs/specs/ux_philosophy.md) for the binding non-build list, the AMBIGUOUS-never-triggers-UI invariant, and the drift watchlist that prevents Norton-style noise creep

---

## 9. Failure Philosophy
- Fail silently whenever possible
- Never block core user workflows
- Prefer under-detection over false positives
- Trust > aggressiveness

---

## 10. Human Approval (STOP CONDITIONS)
Claude MUST halt and request approval before:

1. Modifying **system-level** networking (proxy daemons, firewall rules, routing tables, `pfctl`, `netsh`, OS-level VPN configuration). Opening a localhost loopback listener for the HomeTown Proxy is **permitted** within the port range defined in §3c (unprivileged ports 1024–65535) and does NOT trip this stop — it does not modify system networking.
2. Writing filesystem modification scripts in the Rust daemon
3. Expanding extension permissions beyond:
   - `storage`
   - `tabs`
   - `webNavigation`
   - `notifications` (approved 2026-05-18 for Session Anchor anomaly signaling — high-confidence stable-signal mismatch only; never on soft drift, paste events, or clipboard activity)
   - `scripting` (approved 2026-05-19 for User Watched Domains — programmatic content-script registration via `chrome.scripting.registerContentScripts()` ONLY for hosts the user has explicitly added through the popup AND for which Chrome has granted a per-host permission prompt; never auto-inject, never on hosts the user didn't add)
   - `optional_host_permissions: ['https://*/*']` (approved 2026-05-19 for User Watched Domains — capability declaration only; grants NO host access at install time. Each user-added host triggers `chrome.permissions.request({ origins: ['https://host/*'] })` which Chrome renders as a native per-host prompt the user must explicitly approve. Removal flows must call `chrome.permissions.remove()` to revoke the grant when the user removes the host.)
4. Adding remote code execution, `eval`, or CDN runtime dependencies
5. Introducing AI/ML inference (deterministic logic only)

---

## 11. Git Workflow
- **Default branch:** `main`
- **Workflow:** commit directly to `main`; no feature branches in MVP
- **Push policy:** push to `origin/main` immediately after every commit (founder authorization, MVP scope)
- **No PR review process** during MVP (solo development)
- **Commit messages:** imperative mood, brief context — explain *why* not *what*
- **Never:**
  - force-push to `main`
  - skip hooks (`--no-verify`)
  - amend already-pushed commits
- **Pre-push:** `pnpm verify` must pass (typecheck + lint + test all green)
