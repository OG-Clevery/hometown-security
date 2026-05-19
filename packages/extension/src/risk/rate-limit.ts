// Pure debounce predicate for outbound user signals (chrome.notifications,
// future toast/banner systems). Caller owns the persisted timestamp store
// and supplies the current time; this module never reads clock/storage so
// it stays unit-testable headlessly.

export const NOTIFICATION_WINDOW_MS = 5 * 60 * 1000

export function canFireWithinWindow(
  lastFireAt: number | undefined,
  now: number,
  windowMs: number = NOTIFICATION_WINDOW_MS
): boolean {
  if (lastFireAt === undefined || lastFireAt === 0) return true
  return now - lastFireAt >= windowMs
}
