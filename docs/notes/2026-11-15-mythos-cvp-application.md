# Claude Mythos access via the Cyber Verification Program: notes (paused)

> **Status:** PAUSED 2026-11-15. We'll revisit later. Nothing has been submitted.
> **Resume with:** `/cvp-readiness` in Claude Code (personal skill at `~/.claude/skills/cvp-readiness/`). It re-reads Anthropic's requirements, re-checks readiness and reports what's still open.

## Why

Get Claude Mythos (currently Mythos 5.2) for defensive work on HomeTown Security:
- adversarial review of detection patterns (ReDoS, evasion)
- Session Anchor spoofing tests
- hardening the HomeTown Proxy fail-open path
- review of the Rust daemon before it ships

## How access works (as read 2026-11-15)

- **No self-serve sign-up.** Apply at https://portal.anthropic.com/programs → **Cyber Verification Program**.
- **Tier:** individuals qualify only for **Defense Access**, which covers just the applicant.
- **Plan:** a paid plan is required. On **Pro**, Mythos runs only with paid usage credits.
- **Account security:** the applicant attests to MFA and to API keys replaced at least every 7 days.
- **From 2026-12-15:** Defense Access requires **phishing-resistant MFA** and allows **no static or long-lived API keys**.
- **Identity check:** a physical government photo ID (no photocopies) and a phone camera for a possible live selfie.
- **Data retention:** Mythos keeps data **30 days** for safety monitoring. Decide whether that's acceptable for HomeTown code, given the zero-cloud pitch.
- **Timing:** target review is about 2 days. Reapply after 7 days if declined.
- **Source:** https://support.claude.com/en/articles/14604842-cyber-verification-program. Re-check it before applying; rules change.

## Readiness (checked 2026-11-15)

| Area | Item | Status |
|---|---|---|
| Plan | Pro, eligible | ✅ (Mythos needs paid usage credits on Pro) |
| MFA | Google sign-in with passkey / security key | ✅ Meets the Dec 15 rule. Optional: remove SMS as a Google fallback. |
| MFA | MFA option on the Anthropic account itself | ⚠️ Check claude.ai settings. The article doesn't say which account counts. |
| API keys | Long-lived Anthropic keys in production | ❌ Blocker, see below |
| Console | Keys, organizations, expiry | ⚠️ Not checked yet (Chrome extension was disconnected) |
| Recovery | Google backup codes offline; recovery info current | ⚠️ Confirm |
| ID | Physical, unexpired photo ID; name matches the account | ⚠️ Confirm |
| ID | Phone camera, good light, plain background | ⚠️ Confirm |
| Retention | 30-day retention accepted | ⚠️ Decide |

### The blocker: long-lived API keys

`ANTHROPIC_API_KEY` is set (as a Vercel "sensitive" variable; values were never read) in four deployed projects, last changed between January and September 2026:

| Vercel project | Environments | Last set |
|---|---|---|
| `trove-web` | production, preview | 2026-04-28 |
| `trove-signal-blake` | production | 2026-07-23 |
| `qluu-opportunity-deployment-plan-pricing-onboarding-process-ramp` | production | 2026-09-01 |
| `qluu` | production, preview | 2026-01-27 |

Also uses a key, but wasn't checked:
- Trove's Supabase edge function `analyze-voice-profile` (likely a Supabase secret).
- The `crm` repo, which has no Vercel variable set, so probably a local key.

**Options:**
1. **(Recommended) Separate organizations.** App keys stay in a Console organization that is *not* the one you apply from. CVP approval is per organization. First confirm with Anthropic support that this is acceptable for an individual's attestation.
2. **Rotate to keys that expire within 7 days.** This only works until 2026-12-15, and breaks deployments unless rotation is automated.
3. **Remove the keys** if those apps no longer need AI features.

### Draft question for Anthropic support (send yourself)

> I'd like to apply for CVP Defense Access as an individual. My Anthropic account uses Google sign-in with a passkey. Separately, I run a few small apps that call the Claude API with keys in a Console organization. Can I apply from an organization with no API keys while keeping my app keys in a different organization, and attest truthfully to the key requirements? If not, what setup do you recommend for an individual with production apps?

## Draft application text: "Describe your security work"

Fill in the bracketed part and re-verify every number before submitting (it's under your name).

> I'm an independent developer building **HomeTown Security**, a local-only security suite for small businesses. It does no cloud processing, no telemetry and no machine-learning inference, so detections are deterministic and auditable. It defends against two threats: secrets and customer data leaking into public AI tools, and stolen session cookies being replayed from another device.
>
> **What exists today:**
> - **HomeTown Clipboard** (Chrome MV3 extension) intercepts pastes into AI chat sites and scores them for API keys, private keys, database credentials, SSNs, card numbers and bulk email lists. Above a threshold, it offers to redact before pasting.
> - **Session Anchor** spots session-cookie replay on business domains using stable device signals.
> - **hometown-core** is a shared, runtime-agnostic redaction engine: 25 patterns across 23 categories, with about 1,100 tests across the suite (pairwise idempotency, a labeled false-positive corpus, adversarial performance budgets). The extension redacts through it.
> - **[Is the extension published or used by anyone? If so, say how many users; if not, say it's pre-release.]**
>
> **Recent defensive work** (November 2026, done with Claude Code and independent AI review). Auditing my own product, I found and fixed:
> - a quadratic regex (ReDoS) in JWT detection: 50 KB of crafted input took 1.2 s and blocked the paste handler. In the planned proxy, which passes traffic through unchecked on timeout, this would have become a sanitizer bypass.
> - an email regex costing 20–40 ms per 50 KB, breaking a one-animation-frame budget (now 0.2 ms)
> - redaction that left the tail of long secrets visible
> - missed detection of plain PKCS#8 private keys and of `AWS_SECRET_ACCESS_KEY` values
> - a scoring flaw where harmless hashes triggered a warning with nothing to remove
>
> Every fix went spec-first, with regression tests that fail on the old code.
>
> **How I'd use Mythos (defensive only):**
> - adversarially review every detection pattern for ReDoS and evasion
> - stress-test Session Anchor against fingerprint spoofing
> - harden the upcoming HomeTown Proxy, a localhost proxy that redacts secrets from AI coding-agent traffic, and its fail-open path
> - review the Rust native daemon before it ships
>
> All testing targets my own code and test data.

The supporting commits are on `main` from 2026-11-15. Plans: `docs/superpowers/plans/2026-11-15-hometown-core-pattern-port.md` and `docs/superpowers/plans/2026-11-15-extension-on-hometown-core.md`.

## When resuming

1. Run `/cvp-readiness`. If the date is past 2026-12-15, the no-API-keys rule is in force.
2. Resolve the API-key blocker: ask support (draft above), then set up separate organizations or rotate/remove keys.
3. Check the Console read-only with the Chrome extension connected, and check Trove's Supabase secret.
4. Refresh the numbers in the application text (test counts, pattern count) from the current repo.
5. Apply in the portal. The ID check happens in Anthropic's flow only.
