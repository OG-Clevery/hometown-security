// Phase 2.5 #3 — False-positive corpus audit.
//
// Loads the labeled fixture corpus under __fixtures__/{safe,sensitive,ambiguous}
// and asserts the scoring engine's behavior matches each class's contract:
//
//   safe       → score < threshold (no UI)
//   sensitive  → score >= threshold (UI fires)
//   ambiguous  → score < threshold (UI NEVER fires — hard invariant per
//                docs/specs/ux_philosophy.md; uncertainty → silence)
//
// Acceptance gates (matching the plan in C:\Users\stefo\.claude\plans):
//   SAFE FP rate         ≤ 2%
//   SENSITIVE recall     ≥ 95%
//   AMBIGUOUS escalation = 0% (zero tolerance)
//
// Per-fixture scores are logged for tuning visibility; borderline fixtures
// (within ±20% of threshold) surface so they can be tracked over time.
//
// Fixtures load via import.meta.glob so the test stays Node-types-free.

/// <reference types="vite/client" />

import { describe, it, expect } from 'vitest'
import { score } from './score'

const THRESHOLD = 5

const SAFE_GLOB = import.meta.glob('./__fixtures__/safe/*.txt', {
  query: '?raw',
  import: 'default',
  eager: true
}) as Record<string, string>

const SENSITIVE_GLOB = import.meta.glob('./__fixtures__/sensitive/*.txt', {
  query: '?raw',
  import: 'default',
  eager: true
}) as Record<string, string>

const AMBIGUOUS_GLOB = import.meta.glob('./__fixtures__/ambiguous/*.txt', {
  query: '?raw',
  import: 'default',
  eager: true
}) as Record<string, string>

type Klass = 'safe' | 'sensitive' | 'ambiguous'

interface Result {
  klass: Klass
  filename: string
  score: number
  tripped: boolean
}

function scoreGlob(klass: Klass, glob: Record<string, string>): Result[] {
  return Object.entries(glob)
    .map(([path, text]) => {
      const filename = path.split('/').pop() ?? path
      const s = score(text)
      return { klass, filename, score: s, tripped: s >= THRESHOLD }
    })
    .sort((a, b) => a.filename.localeCompare(b.filename))
}

const safe = scoreGlob('safe', SAFE_GLOB)
const sensitive = scoreGlob('sensitive', SENSITIVE_GLOB)
const ambiguous = scoreGlob('ambiguous', AMBIGUOUS_GLOB)

const safeFPs = safe.filter((r) => r.tripped)
const sensitiveMisses = sensitive.filter((r) => !r.tripped)
const ambiguousEscalations = ambiguous.filter((r) => r.tripped)

const safeFPRate = safeFPs.length / safe.length
const sensitiveRecall = (sensitive.length - sensitiveMisses.length) / sensitive.length
const ambiguousEscalationRate = ambiguousEscalations.length / ambiguous.length

const borderlineLow = THRESHOLD * 0.8
const borderlineHigh = THRESHOLD * 1.2
const borderlines = [...safe, ...sensitive, ...ambiguous].filter(
  (r) => r.score >= borderlineLow && r.score <= borderlineHigh
)

function pct(n: number): string {
  return `${(n * 100).toFixed(1)}%`
}

function printSection(title: string, rows: Result[], expectTrip: boolean): void {
  console.log(`\n${title}`)
  for (const r of rows) {
    const ok = r.tripped === expectTrip
    const note = ok
      ? ''
      : expectTrip
        ? '  ← MISS'
        : r.klass === 'ambiguous'
          ? '  ← ESCALATION VIOLATION'
          : '  ← FP'
    console.log(`  ${String(r.score).padStart(3)}  ${r.filename}${note}`)
  }
}

console.log('\n========== FP corpus audit (Phase 2.5 #3) ==========')
console.log(`Threshold: ${THRESHOLD}`)
printSection('SAFE  (must score < threshold):', safe, false)
printSection('SENSITIVE  (must score >= threshold):', sensitive, true)
printSection('AMBIGUOUS  (must score < threshold; UI NEVER fires):', ambiguous, false)
console.log('\nAggregate:')
console.log(`  SAFE FP rate:           ${pct(safeFPRate)}  (target ≤ 2%)`)
console.log(`  SENSITIVE recall:       ${pct(sensitiveRecall)}  (target ≥ 95%)`)
console.log(`  AMBIGUOUS escalation:   ${pct(ambiguousEscalationRate)}  (target 0%)`)
if (borderlines.length > 0) {
  console.log(
    `\nBorderline (within ±20% of threshold, i.e. score in [${borderlineLow}, ${borderlineHigh}]):`
  )
  for (const r of borderlines) {
    console.log(`  [${r.klass}] ${r.score}  ${r.filename}`)
  }
}
console.log('====================================================\n')

describe('FP corpus audit (Phase 2.5 #3)', () => {
  it('SAFE fixtures all score below threshold', () => {
    for (const r of safe) {
      expect(
        r.score,
        `SAFE fixture "${r.filename}" tripped at score ${r.score} (threshold ${THRESHOLD})`
      ).toBeLessThan(THRESHOLD)
    }
  })

  it('SENSITIVE fixtures all score at or above threshold', () => {
    for (const r of sensitive) {
      expect(
        r.score,
        `SENSITIVE fixture "${r.filename}" missed at score ${r.score} (threshold ${THRESHOLD})`
      ).toBeGreaterThanOrEqual(THRESHOLD)
    }
  })

  // Hard invariant per ux_philosophy.md: uncertainty must never escalate to UI.
  // This is a product-level rule, not a soft target — zero tolerance.
  it('AMBIGUOUS fixtures NEVER trigger UI (hard invariant, zero tolerance)', () => {
    for (const r of ambiguous) {
      expect(
        r.score,
        `AMBIGUOUS fixture "${r.filename}" escalated at score ${r.score} — uncertainty must never trigger UI per ux_philosophy.md`
      ).toBeLessThan(THRESHOLD)
    }
  })

  it('aggregate SAFE FP rate ≤ 2%', () => {
    expect(safeFPRate).toBeLessThanOrEqual(0.02)
  })

  it('aggregate SENSITIVE recall ≥ 95%', () => {
    expect(sensitiveRecall).toBeGreaterThanOrEqual(0.95)
  })

  it('aggregate AMBIGUOUS escalation rate is exactly 0', () => {
    expect(ambiguousEscalationRate).toBe(0)
  })
})
