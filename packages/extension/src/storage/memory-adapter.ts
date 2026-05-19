import type { StorageAdapter } from './types'

export function createMemoryAdapter(
  initial?: Record<string, unknown>
): StorageAdapter {
  const store = new Map<string, unknown>(Object.entries(initial ?? {}))
  return {
    async get(key) {
      return store.get(key)
    },
    async set(key, value) {
      store.set(key, value)
    }
  }
}
