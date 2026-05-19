// Unified risk level. Lifts detection signals (clipboard score, fingerprint
// comparison) into a single ordinal so future signals (e.g., new detectors)
// produce values the UI already knows how to surface.
//
// Note on policy: the mapping from RiskLevel to UI surfaces is intentionally
// inline at each call site, NOT centralized in a global table. The
// chrome.notifications surface is governance-constrained (CLAUDE.md §10,
// .claude/rules/extension.md) to the fingerprint stable-mismatch flow only;
// keeping that constraint at the background.ts call site makes the
// invariant locally visible and harder to violate by accident.

import type { ComparisonResult } from '../fingerprint/compare'

export type RiskLevel = 'low' | 'medium' | 'high'

// Clipboard score → risk level.
// low:    below action threshold (silent allow)
// medium: at threshold (one detection — show modal)
// high:   ≥ 2× threshold (multiple detections — show modal, future: more emphasis)
export function riskFromScore(score: number, threshold: number): RiskLevel {
  if (score < threshold) return 'low'
  if (score < threshold * 2) return 'medium'
  return 'high'
}

// Fingerprint comparison → risk level.
// low:    first-run anchor, or matching device
// medium: semi-stable drift (log only)
// high:   stable-signal mismatch (badge + notification)
export function riskFromFingerprint(result: ComparisonResult): RiskLevel {
  if (result.reason === 'stable-mismatch') return 'high'
  if (result.reason === 'fuzzy-drift') return 'medium'
  return 'low'
}
