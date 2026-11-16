# @hometown-security/hometown-core

Deterministic, runtime-agnostic redaction engine for the HomeTown Security Suite.

Consumed by:
- `@hometown-security/extension` (HomeTown Clipboard)
- `@hometown-security/proxy` (HomeTown Proxy — planned)

## Hard rules

Four invariants govern this package. Violating any of them is a design regression, not a code-review nit. See:

`docs/superpowers/specs/2026-05-24-hometown-suite-restructure-and-core-design.md` §6.8

Summary:
1. **No bundling.** Build with `tsc` only. No `tsup`, `esbuild`, `rollup`, etc. in this package's deps.
2. **All detection patterns live in `docs/specs/detection_patterns.md`.** Patterns are re-implemented in `src/patterns/*.ts` with the source-of-truth header comment.
3. **Runtime-agnostic.** No Node-only or browser-only APIs. The same compiled output runs in MV3, Node ≥ 20, and browsers.
4. **Pure and deterministic.** No I/O, no mutation, no callbacks. Same input → identical output.

## Public API

```ts
import { sanitize, PLACEHOLDERS } from '@hometown-security/hometown-core'

sanitize(text)                    // default: high-confidence patterns
sanitize(text, { strict: true })  // also strict-only, lower-confidence patterns
```

- Returns the input with each detected secret replaced by a fixed placeholder, `[REDACTED_<CATEGORY>]`. Use the `PLACEHOLDERS` constants; never hard-code the strings.
- **Ungated by design.** Every match is redacted. Consumers that want score- or consent-based gating (the extension's modal) apply it before calling.
- **Idempotent, as a tested property:** `sanitize(sanitize(x)) === sanitize(x)`. It's checked for every ordered pair of categories in both modes (`src/idempotency.test.ts`) and across the labeled fixture corpus.
- **Bias:** when in doubt, don't redact. Stripe test keys (`sk_test_`, `pk_test_`) are never redacted.

## Registered patterns

25 patterns (24 default + 1 strict-only) covering 23 placeholder categories, in registry order. Order matters: earlier patterns win overlaps. Each entry in `docs/specs/detection_patterns.md` names its pattern and placeholder.

| # | Pattern | Placeholder | Notes |
|---|---|---|---|
| 1 | `pem.private_key_block` | `PRIVATE_KEY` | whole multi-line block; incl. plain PKCS#8 |
| 2 | `db.connection_string` | `DB_URI` | whole URL; skips doc-placeholder passwords |
| 3 | `anthropic.api_key` | `ANTHROPIC_KEY` | |
| 4 | `openai.project_key` | `OPENAI_KEY` | |
| 5 | `openrouter.api_key` | `OPENROUTER_KEY` | |
| 6 | `stripe.live_key` | `STRIPE_KEY` | live keys only |
| 7 | `openai.legacy_key` | `OPENAI_KEY` | after every other `sk-` vendor |
| 8 | `aws.access_key_id` | `AWS_KEY` | |
| 9 | `github.token` | `GITHUB_TOKEN` | |
| 10 | `jwt.generic` | `JWT` | linear-time lookbehind |
| 11 | `google.api_key` | `GOOGLE_API_KEY` | |
| 12 | `slack.token` | `SLACK_TOKEN` | |
| 13 | `npm.token` | `NPM_TOKEN` | |
| 14 | `pypi.token` | `PYPI_TOKEN` | |
| 15 | `sendgrid.api_key` | `SENDGRID_KEY` | |
| 16 | `twilio.api_key_sid` | `TWILIO_KEY` | |
| 17 | `square.oauth` | `SQUARE_TOKEN` | |
| 18 | `newrelic.api_key` | `NEW_RELIC_KEY` | |
| 19 | `aws.secret_assignment` | `AWS_SECRET` | value only |
| 20 | `generic.secret_assignment` | `SECRET` | whole value, key and quotes kept |
| 21 | `aws.secret_proximity` | `AWS_SECRET` | **strict only**; near `aws`/`AKIA`; entropy gate |
| 22 | `pii.us_ssn` | `SSN` | |
| 23 | `pii.credit_card` | `CREDIT_CARD` | Luhn-validated |
| 24 | `pii.us_routing` | `ROUTING_NUMBER` | keyword within 50 chars |
| 25 | `pii.bulk_email` | `EMAIL_LIST` | 5+ emails; lists collapse to one |

`SECRET`'s design-doc role as a strict high-entropy catch-all isn't implemented yet. Today it's used only by the assignment pattern.

## Adding a pattern

1. Spec entry first in `docs/specs/detection_patterns.md`, with every Format Contract field.
2. `src/patterns/<name>.ts` starting with the source-of-truth header, plus `<name>.test.ts` with the spec's positives and negatives.
3. Register it in `src/patterns/index.ts` at the right position.
4. Add a sample to `src/idempotency.test.ts`. A missing sample fails the build.
5. `pnpm verify`. The performance tests fail any 50 KB input that takes ≥ 50 ms.

## Performance

`pnpm bench`, means on 50 KB (design doc §6.5 target ≤ 30 ms): every category mixed 1.5 ms (strict 2.0 ms); adversarial inputs ≤ 0.5 ms. Measured 2026-11-15.
