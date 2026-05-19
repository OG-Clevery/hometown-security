# System Architecture

## Phase Model

### Phase 1–2 (current)
- Browser-only
- No native messaging
- No system-level access
- All logic in MV3 extension contexts

### Phase 3+ (future, gated by explicit founder approval)
- Rust daemon introduced
- Native Messaging bridge from extension
- System-level operations remain isolated to the daemon
- See [`.claude/rules/daemon.md`](../../.claude/rules/daemon.md)

---

## MV3 Constraints
- Service worker is **ephemeral** — assume frequent suspension
- No reliance on global state in memory
- Must rehydrate from `chrome.storage.local` on wake
- Event listeners must register at top-level script scope (not inside async init blocks, not inside `DOMContentLoaded`)

---

## Event Model
- Fully event-driven
- No polling loops
- No persistent background execution
- Acceptable triggers:
  - `webNavigation.onBeforeNavigate`
  - `tabs.onUpdated`
  - DOM `paste` events (content script, scoped to AI domains only)

---

## Component Separation

| File | Responsibility |
|------|----------------|
| `background.ts` | Service worker logic, storage orchestration, navigation listeners |
| `content.ts` | DOM interaction, paste interception, modal rendering (Shadow DOM) |
| `popup.ts` | UI only; reads/writes config via storage |
| `src/storage/` | Typed storage utilities + migration runners |
| `src/heuristics/` | Pure scoring and sanitization (no browser globals) |
| `src/fingerprint/` | Fingerprint generation + comparison (isolated for headless testing) |

---

## Trust Boundaries (internal)
- **Background ↔ Content:** message-passing only; never share live object references
- **Content ↔ Popup:** no direct comms; route via background
- **Extension ↔ Daemon (Phase 3+):** Native Messaging only, validated message schemas

---

## CSP & Code-Loading Discipline
- No `eval`, no `Function()`, no `new Function()`
- No CDN-hosted runtime dependencies
- No inline scripts in any rendered HTML
- All assets bundled at build time via Vite
- Shadow DOM styling is inline within the Shadow DOM only — no external stylesheets

---

## Permissions (manifest.json — frozen)
Allowed:
- `storage`
- `tabs`
- `webNavigation`
- `notifications` (founder-approved 2026-05-18 for Session Anchor stable-mismatch signaling only — see `session_anchor.md` Decision Logic and `.claude/rules/extension.md` §Notification Discipline)

Any addition requires founder approval (see CLAUDE.md §10).
