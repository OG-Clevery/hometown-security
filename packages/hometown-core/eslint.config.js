import tseslint from 'typescript-eslint'

// hometown-core is runtime-agnostic (CLAUDE.md §3b). It must compile
// against neither Node-only nor browser-only APIs. The structural
// guardrail for that lives in src/package-invariants.test.ts (Hard Rule
// 3); this eslint config keeps the lint surface minimal and consistent
// with the rest of the monorepo.

export default tseslint.config(
  {
    ignores: ['dist/**', 'node_modules/**', '**/*.config.{js,ts}']
  },
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }
      ]
    }
  }
)
