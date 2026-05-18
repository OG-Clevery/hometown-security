# Session Anchor Specification

## Purpose
Detect session anomalies by comparing a structured browser fingerprint across visits to protected business domains.

---

## Fingerprint Structure

### Stable Signals (must match exactly)
- `hardwareConcurrency`
- `platform`
- `timezone`

### Semi-Stable Signals (fuzzy match within tolerance threshold)
- WebGL renderer
- WebGL unmasked vendor (graceful fallback required if `WEBGL_debug_renderer_info` is unavailable)
- Canvas rendering hash
- AudioContext fingerprint (computed once on install, cached aggressively)
- Screen properties (`width`, `height`, `colorDepth`)

---

## Fingerprint Generation
- Browser APIs only — no external calls
- SHA-256 the full structured object via Web Crypto for storage binding
- Must be deterministic given identical input signals
- AudioContext fingerprint computed exactly once at install time and cached

---

## Storage Schema
Stored in `chrome.storage.local`:

```json
{
  "schemaVersion": 1,
  "fingerprint": {
    "stable": { ... },
    "semiStable": { ... }
  },
  "hash": "sha256:...",
  "anchoredAt": 1715000000000
}
```

See [data_models.md](./data_models.md) for migration rules.

---

## Comparison Logic
- **Stable signals** → exact match required
- **Semi-stable signals** → tolerance-based similarity comparison (NOT equality)
- **NEVER** rely on raw hash equality alone as the sole validation mechanism

The comparison module must be a pure function:

```ts
function compareFingerprints(stored, current): {
  isMatch: boolean;
  similarity: number;
  reason: 'first-run' | 'match' | 'fuzzy-drift' | 'stable-mismatch';
}
```

It must NOT reference `navigator`, `window`, `chrome`, or any other runtime global — so it can be tested headlessly.

---

## Decision Logic (on protected-domain navigation)

1. Compute current fingerprint
2. Load stored fingerprint from `chrome.storage.local`
3. Compare:
   - **No stored fingerprint** → store current, no warning (first-run anchor)
   - **Stable match + semi-stable within threshold** → silent pass
   - **Stable match + semi-stable outside threshold** → log ephemerally, no UI
   - **Stable signals differ** → show "Unexpected device profile" modal:
     - `[ Continue ]` (default — also re-anchors the fingerprint to current)
     - `[ Re-verify on trusted device first ]` (user-initiated lockdown — does not block navigation, just dismisses)

**We NEVER block navigation.** UX trust > aggressive enforcement (per CLAUDE.md §9).

---

## Performance Rules
- Compute AudioContext fingerprint once on install; cache aggressively
- Rate-limit recomputation (no per-page recompute)
- All operations must remain within a single animation frame
- Comparison must not invoke any async DOM operations

---

## Testability
See [testing_fingerprints.md](./testing_fingerprints.md). Comparison logic must be isolated from browser globals for headless test execution.
