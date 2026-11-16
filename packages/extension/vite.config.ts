/// <reference types="vitest" />
import { defineConfig } from 'vite'
import { crx } from '@crxjs/vite-plugin'
import manifest from './src/manifest.config'

// "hometown-source" resolves @hometown-security/hometown-core to its
// TypeScript source (see that package's exports), so the extension never
// depends on core's dist/ being built first (fresh CI clones have none).
const SOURCE_CONDITION = 'hometown-source'

export default defineConfig({
  plugins: [crx({ manifest })],
  // Vite 5: resolve.conditions are ADDED to the built-in ones, and vitest's
  // SSR resolver inherits them (verified: core-wiring.test.ts passes with no
  // core dist/). Vite 6 replaces the defaults instead; revisit on upgrade.
  resolve: { conditions: [SOURCE_CONDITION] },
  build: {
    target: 'es2022',
    sourcemap: true,
    rollupOptions: {
      output: {
        chunkFileNames: 'assets/[name]-[hash].js'
      }
    }
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts']
  }
})
