// Luhn checksum used by both scoring (credit-card validation in patterns.ts)
// and sanitization (selective redaction in sanitize.ts). Extracted to keep
// the single algorithm in one place.

export function luhnValid(num: string): boolean {
  let sum = 0
  let alt = false
  for (let i = num.length - 1; i >= 0; i--) {
    let n = parseInt(num[i], 10)
    if (alt) {
      n *= 2
      if (n > 9) n -= 9
    }
    sum += n
    alt = !alt
  }
  return sum % 10 === 0
}
