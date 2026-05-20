# Extension Rules — HomeTown Security

- Must follow Manifest V3 constraints strictly
- Only allowed permissions: `storage`, `tabs`, `webNavigation`, `notifications`, `scripting`
- Only allowed `optional_host_permissions`: `https://*/*` (capability declaration; never auto-granted)
- No additional permissions without explicit founder approval

## Scripting + Optional Host Permissions Discipline
- `scripting` is used ONLY to register/unregister content scripts for hosts the user has explicitly added through the popup's Watched Domains section
- Never auto-inject or auto-register on hosts the user didn't add
- Never use `chrome.scripting.executeScript` to run arbitrary code outside the registered content-script flow
- Each user-added host MUST go through `chrome.permissions.request({ origins: ['https://host/*'] })` first; on denial, do nothing
- Removal of a watched host MUST call `chrome.permissions.remove()` to revoke the per-host grant — leftover host permissions are a trust-contract violation
- The optional-host-permissions wildcard (`https://*/*`) declares capability only; no host has access until the user grants it per-host via the native Chrome prompt

## Notification Discipline
- `chrome.notifications.create` may fire ONLY on stable-signal mismatch in the Session Anchor flow
- Never on soft drift (fuzzy-drift)
- Never on first-run anchoring
- Never on clipboard / paste activity
- Body text must be non-alarmist and short (CLAUDE.md §9)

## Performance
- No polling loops
- No persistent background execution
- All logic must be event-driven
- Clipboard analysis must complete within one animation frame

## Clipboard Handling
- Only trigger on approved AI domains (see `docs/specs/data_models.md` → `aiDomains`)
- No global paste interception
- No MutationObservers for input fields
- Must remain non-blocking

## Storage
- All stored objects must include `schemaVersion`
- No raw clipboard storage ever
- `chrome.storage.local` only (no `localStorage`, no `IndexedDB`)
- See `docs/specs/data_models.md` for migration rules

## Code Loading
- No `eval`, no `Function()`, no dynamic code generation
- No CDN runtime dependencies
- All assets bundled at build time
- No inline scripts in any rendered HTML

## Architectural Discipline
- Background ↔ content communication via message-passing only
- Listeners register at top-level scope (never inside async init)
- Service worker must rehydrate from storage on wake — no in-memory globals
