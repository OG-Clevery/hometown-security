import { describe, it, expect } from 'vitest'
import { canFireWithinWindow, NOTIFICATION_WINDOW_MS } from './rate-limit'

describe('canFireWithinWindow', () => {
  it('allows firing when no prior timestamp', () => {
    expect(canFireWithinWindow(undefined, 1000)).toBe(true)
  })

  it('treats zero as "never fired" and allows', () => {
    expect(canFireWithinWindow(0, 1000)).toBe(true)
  })

  it('suppresses within the window', () => {
    const last = 1_000_000
    const now = last + NOTIFICATION_WINDOW_MS - 1
    expect(canFireWithinWindow(last, now)).toBe(false)
  })

  it('allows exactly at the window boundary', () => {
    const last = 1_000_000
    const now = last + NOTIFICATION_WINDOW_MS
    expect(canFireWithinWindow(last, now)).toBe(true)
  })

  it('allows after the window has passed', () => {
    const last = 1_000_000
    const now = last + NOTIFICATION_WINDOW_MS + 10_000
    expect(canFireWithinWindow(last, now)).toBe(true)
  })

  it('respects a custom window', () => {
    const last = 1_000_000
    const fiveSec = 5_000
    expect(canFireWithinWindow(last, last + 4_999, fiveSec)).toBe(false)
    expect(canFireWithinWindow(last, last + 5_000, fiveSec)).toBe(true)
  })
})
