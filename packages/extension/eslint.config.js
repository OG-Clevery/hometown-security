import tseslint from 'typescript-eslint'

// Cloud-free guardrails (CLAUDE.md §1, §5):
// any outbound network or sync-storage primitive in extension source code
// fails lint. Tests are exempt so fixture servers can use Node's http.
const NO_NETWORK = 'No outbound network — CLAUDE.md §1 zero-cloud contract.'

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      '**/*.config.{js,ts}',
      'tests/e2e/.test-extension/**',
      'tests/e2e/.user-data/**',
      'test-results/**',
      'playwright-report/**'
    ]
  },
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }
      ]
    }
  },
  {
    files: ['src/**/*.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: NO_NETWORK },
        { name: 'XMLHttpRequest', message: NO_NETWORK },
        { name: 'EventSource', message: NO_NETWORK },
        { name: 'WebSocket', message: NO_NETWORK }
      ],
      'no-restricted-properties': [
        'error',
        {
          object: 'navigator',
          property: 'sendBeacon',
          message: NO_NETWORK
        },
        {
          object: 'window',
          property: 'fetch',
          message: NO_NETWORK
        }
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "MemberExpression[object.type='MemberExpression'][object.object.name='chrome'][object.property.name='storage'][property.name='sync']",
          message:
            'chrome.storage.sync is cloud-synced via the user Google account — use chrome.storage.local (CLAUDE.md §5).'
        },
        {
          selector:
            "MemberExpression[object.type='MemberExpression'][object.object.name='chrome'][object.property.name='storage'][property.name='managed']",
          message:
            'chrome.storage.managed is enterprise-policy-set; outside Phase 1–2 scope.'
        }
      ]
    }
  }
)
