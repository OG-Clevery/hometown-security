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

`sanitize(text, options?)` — redacts secrets in `text` and returns the sanitized string.

(API surface lands incrementally; see the design doc for the full spec.)
