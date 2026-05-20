# UX Philosophy — Silent Until Necessary

This file codifies the UX discipline behind HomeTown Security so future
contributors (human or AI) cannot drift into Norton-style noise without
an explicit founder amendment to this file plus [non_goals.md](./non_goals.md).

This is a binding spec, not a recommendation.

---

## 1. Core rule

> If a feature exists primarily to show activity rather than prevent risk,
> don't build it.

Reassurance metrics, activity feeds, weekly summaries, and "we scanned X
today" panels look like product value and are actually product debt. They
manufacture noise to justify the product's existence — the exact failure
mode that made legacy antivirus tools annoying enough that users started
disabling them. Restraint is the position.

The two product affordances that *do* exist (the Clipboard Sanitizer modal and
the Session Anchor anomaly notification) are scarce by design. If we make
them less scarce, they stop signaling anything.

---

## 2. Three states

The product has exactly three user-visible states. Visuals follow
[CLAUDE.md §8](../../CLAUDE.md) — Obsidian Black surface, restrained
lime green only for verified-active confirmation, red only for genuine
anomaly.

| State | Meaning to the user | Visual |
|---|---|---|
| ACTIVE | "Protection is on and watching on protected domains." | Calm green status text. No motion. No counters. |
| PAUSED | "Nothing is watching right now." Slightly uncomfortable on purpose — healthy tension, not a nag. | Neutral gray. Sub-text: "no monitoring." |
| ANOMALY | "Something unusual happened. Here are clear next steps." | Focused red. No animation, no dramatics. |

No fourth state. No "Learning Mode," no "Calibrating," no "Initializing."
First-run is silent; the user discovers the product by *not noticing it*.

---

## 3. Classification invariant — uncertainty resolves to silence

When a detector is uncertain — score within the AMBIGUOUS band, or any
signal the classifier can't confidently attribute — the product does
**nothing visible**. No modal, no notification, no badge, no popup
highlight. This is a hard product rule, not a tunable threshold.

The failure mode this prevents is "soft escalation creep": a future
weight change quietly turns a benign pattern into a modal-triggering
event because the borderline cases inched over the line. Soft escalation
is what makes security tools feel "annoying but technically right." The
right answer to uncertainty is silence.

The FP corpus (`packages/extension/src/heuristics/__fixtures__/`) maintains
an `ambiguous/` class explicitly to lock this invariant in tests with
zero tolerance.

---

## 4. Two interruption surfaces — earned, rare, justified

The product is allowed to interrupt the user in exactly two places:

1. **Clipboard Sanitizer modal** (on AI domains, paste of high-confidence
   sensitive content). One in-modal explanation surface — the redacted
   preview of *what* was detected (kind + masked token). Single line.
   No score, no risk-level, no metrics dashboard. Default action is
   "Paste anyway" (focused on render; Enter and Escape both resolve to
   it). Sanitize is the secondary path. The Trust this domain link
   exists for users who know a host is safe.
2. **Session Anchor notification** (on stable-fingerprint mismatch only,
   per [session_anchor.md](./session_anchor.md) and [extension.md](../../.claude/rules/extension.md)
   Notification Discipline). One short, non-alarmist sentence. Subject
   to the per-domain rate-limit so repeated visits don't repeat the
   notification.

That's it. Anything else — a paste decision, a near-miss, a passive
observation — happens silently or not at all.

---

## 5. Explicit non-build list

Do not build, do not propose to build, do not add a "minimal version of":

- Protection score (numeric or visual)
- Threats-blocked-today / weekly-report panels
- Security insights / advisory feeds
- Activity timeline / recent-activity feed / "Last action" line
- EventTrace buffer / LETB / "observability layer" — any persistent
  store of paste-event or detection-event metadata
- Shadow Evaluation Mode in production runtime
- Near-miss counters or "we would have warned you" tallies
- 48-hour or any-hour passive observation windows
- "We scanned X items today" reassurance loops
- Upgrade-to-premium prompts
- Animated icons, blinking badges, sound effects

Each of these is rejected at the spec level. Implementation begins only
after a founder-authorized amendment removing the item from this list AND
from [non_goals.md](./non_goals.md).

---

## 6. Drift watchlist — the real mechanism

The pattern to watch for isn't "telemetry vocabulary." It's the
**control-loop completion instinct**: a reviewer (human or AI) sees a
system without a visible feedback surface and reflexively proposes one,
which becomes a "visibility layer," which becomes persistent state,
which becomes behavioral reconstruction. The instinct is valid in most
software systems and is invalid in this one.

Watch for proposals that introduce **any persistent data structure**
(regardless of name) to close a feedback loop. Common renames to be
wary of:

- "observability layer"
- "shadow evaluation" / "shadow mode"
- "event trace buffer" / "EventTrace" / "LETB"
- "local incident log"
- "policy engine"
- "self-calibrating classifier"
- "replay harness" (as a separate runtime subsystem rather than a build-time
  test corpus)
- "learning mode" / "passive observation window"
- "near-miss count" / "would-have-warned counter"

The feedback loop in this product runs through two paths only:

1. **Build time:** the FP corpus tests
   (`packages/extension/src/heuristics/fp-corpus.test.ts`) — synthetic
   fixtures, labeled SAFE / SENSITIVE / AMBIGUOUS, with numeric
   acceptance gates. Tuning happens here, never at runtime.
2. **Opt-in manual diagnostic export** (deferred, founder-authorized).
   The user explicitly clicks "export diagnostic" and emails the JSON
   to the founder. Zero passive collection. Not yet built.

There is no third path.

---

## 7. What this preserves

The product's market position is "zero-cloud, zero-surveillance."
Competing on detection-data scale against Microsoft Defender or
CrowdStrike is a losing game. Competing on *trust* — by demonstrably
not watching the user — is a winning game and the entire reason the
product exists. Every drift toward visibility, observability, or
"learning" erodes that trust faster than the same change improves
detection.

When the trade is "small UX win for small loss in trust contract,"
the answer is no. Trust > aggressiveness. Under-detection > false
positives. Silence > activity feeds. This file is the durable form
of those choices.
