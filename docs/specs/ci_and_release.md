# CI & Release

## Local Gates
Run before every commit (simple npm scripts — no `husky` bloat):

- `pnpm typecheck` — `tsc --noEmit`, strict mode
- `pnpm lint` — ESLint, zero warnings allowed
- `pnpm test` — Vitest, 100% pass

A combined `pnpm verify` script must run all three sequentially.

---

## CI Gates (GitHub Actions)
- **Trigger:** every PR + every push to `main`
- **Required to merge:** typecheck + lint + test all green
- **Bundle size check:** extension build artifact must stay under `[TBD] KB` (set after first successful production build)
- CI workflow file lives at `.github/workflows/verify.yml`

---

## Release Process (Chrome Web Store)
- Manual version bump in `manifest.json` AND root `package.json` (versions must match)
- Git tag: `v0.1.0` semver format
- Artifact: `packages/extension/dist/` zipped
- Upload: via CWS publisher account (ownership TBD per founder open question)
- No auto-release in MVP — release notes written by hand

---

## Coverage Policy
- **No global coverage threshold required** (per CLAUDE.md anti-bloat principle)
- **BUT:** every pattern in [detection_patterns.md](./detection_patterns.md) must have:
  - At least one positive test case
  - At least one negative test case
- Every migration function must have a frozen-fixture unit test
- Every public function in `src/heuristics/`, `src/fingerprint/`, and `src/storage/` must have at least one direct test

---

## Versioning
- Semver: `MAJOR.MINOR.PATCH`
- Pre-1.0: breaking changes allowed in MINOR bumps; document in `CHANGELOG.md`
- Post-1.0: breaking changes require MAJOR bump and a matching schema migration
