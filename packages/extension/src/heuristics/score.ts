import { PATTERNS } from './patterns'

const SORTED_PATTERNS = [...PATTERNS].sort((a, b) => a.priority - b.priority)

export function score(text: string): { total: number; matched: string[] } {
  let total = 0
  const matched: string[] = []
  for (const p of SORTED_PATTERNS) {
    const hits = p.scan(text)
    if (hits > 0) {
      total += hits * p.weight
      matched.push(p.id)
    }
  }
  return { total, matched }
}
