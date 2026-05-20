# HomeTown Security — MVP Feature Overview

## Core Features

### 1. Session Anchor
A deterministic, device-bound browser fingerprinting system used to detect session anomalies on protected business domains.

- Uses stable + semi-stable signals
- SHA-256 binding via Web Crypto
- Evaluated via similarity thresholds (never raw hash equality)
- Decision logic: never blocks navigation; warns only on stable-signal mismatch

See: [session_anchor.md](./session_anchor.md)

---

### 2. Clipboard Sanitizer
A deterministic, event-driven paste interception system that detects and optionally sanitizes sensitive data before it is pasted into AI tools or bulk-ingestion interfaces.

- Activates only on approved AI domains (see [data_models.md](./data_models.md))
- Uses regex + heuristic scoring (see [detection_patterns.md](./detection_patterns.md))
- Defaults to low-friction UX: "Continue Paste" is always the default action

See:
- [clipboard_sanitizer.md](./clipboard_sanitizer.md)
- [heuristics.md](./heuristics.md)
- [detection_patterns.md](./detection_patterns.md)

---

### 3. Premium Workspace UI
Minimal, high-trust interface.

- Single primary toggle: "Secure My Workspace"
- No dashboards, no analytics, no noisy metrics
- Clean first-run diagnostic toast: "Workspace secured — X business domains now protected."

See [ux_philosophy.md](./ux_philosophy.md) for the binding UX discipline
(silent-until-necessary, AMBIGUOUS-never-triggers-UI, explicit non-build
list) that future features must respect.

---

## MVP Constraints
- 100% local execution
- No telemetry
- No background surveillance
- No cloud dependency
- Deterministic security only (no ML, no probabilistic inference)
