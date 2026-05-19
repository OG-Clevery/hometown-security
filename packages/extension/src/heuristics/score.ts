import { PATTERNS } from './patterns'

const SORTED_PATTERNS = [...PATTERNS].sort((a, b) => a.priority - b.priority)

export function score(text: string): number {
  let total = 0
  for (const p of SORTED_PATTERNS) {
    total += p.scan(text) * p.weight
  }
  return total
}
