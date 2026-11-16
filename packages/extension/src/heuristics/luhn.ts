// Luhn checksum for credit-card detection in patterns.ts and preview.ts.
// Redaction uses hometown-core's own Luhn check (patterns/_luhn.ts).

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
