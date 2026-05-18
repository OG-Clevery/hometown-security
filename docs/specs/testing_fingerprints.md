# Test Specification — Session Anchor Comparison

## Framework Requirement
- **Framework:** Vitest (mandatory)
- **Command:** `pnpm test`
- **Environment:** Must be executable in a headless environment with no browser globals
- The fingerprint comparison module must accept fingerprint objects as parameters — no references to `navigator`, `window`, or `chrome` inside the comparison function

---

## Core Constraint
Fingerprint comparison must be fully isolated from extension runtime. Pure function signature:

```ts
function compareFingerprints(stored, current): {
  isMatch: boolean;
  similarity: number;
  reason: 'first-run' | 'match' | 'fuzzy-drift' | 'stable-mismatch';
};
```

---

## Required Test Cases

### F1. Identity Match (Exact)
- **Input:** two identical fingerprint objects (stable + semi-stable both match)
- **Expected:** `isMatch: true`, `similarity: 1.0`, `reason: 'match'`

### F2. Legitimate Environmental Shift (Fuzzy Success)
- **Input:** identical stable signals; minor variation in canvas hash (single-byte diff)
- **Expected:** `isMatch: true`, similarity within accepted threshold, `reason: 'match'`

### F3. Imposter Spoofing (Hard Failure)
- **Input:** different `hardwareConcurrency` between stored and current
- **Expected:** `isMatch: false`, `reason: 'stable-mismatch'`, anomaly triggered immediately

### F4. Spoofed Platform (DevTools Override)
- **Input:** stored `platform: "MacIntel"`, current `platform: "Win32"`
- **Expected:** `isMatch: false`, `reason: 'stable-mismatch'`

### F5. Timezone Change (Travel scenario — should still flag)
- **Input:** stored `timezone: "America/Chicago"`, current `timezone: "Europe/London"`
- **Expected:** `isMatch: false`, `reason: 'stable-mismatch'` (we err on the side of warning; user can re-anchor via `Continue`)

### F6. Threshold Boundary Stability
- **Input:** semi-stable similarity score exactly at the threshold
- **Expected:** consistent decision across repeated calls (no flapping between match/no-match)

### F7. First-Run (No Stored Fingerprint)
- **Input:** `stored: null`, `current: validFingerprint`
- **Expected:** `reason: 'first-run'`, NOT classified as anomaly

### F8. Semi-Stable Drift Beyond Threshold (Soft Fail)
- **Input:** identical stable signals; semi-stable similarity well below threshold (e.g., different WebGL renderer)
- **Expected:** `isMatch: false`, `reason: 'fuzzy-drift'` — should log only, no UI per session_anchor.md decision logic

### F9. Determinism
- **Input:** same fingerprint pair, compared 100 times
- **Expected:** identical result every call

---

## Completion Criteria
- All tests run without any browser APIs
- 100% deterministic output across runs
- All cases pass via `pnpm test`
- Comparison function has zero references to `navigator`, `window`, `chrome`, `document`, or `performance`
