import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { formatAgoShort } from './DateFormat'

describe('formatAgoShort', () => {
  const now = new Date('2026-12-23T12:00:00Z')
  const ago = (s: number) => now.getTime() / 1000 - s

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(now)
  })
  afterEach(() => vi.useRealTimers())

  it('counts minutes, hours and days in short form', () => {
    expect(formatAgoShort(ago(20))).toBe('Just now')
    expect(formatAgoShort(ago(12 * 60))).toBe('12m ago')
    expect(formatAgoShort(ago(5 * 3600))).toBe('5h ago')
    expect(formatAgoShort(ago(6 * 86400))).toBe('6d ago')
  })

  it('falls back to a short date past a month', () => {
    expect(formatAgoShort(ago(40 * 86400))).toBe('Nov 13')
    expect(formatAgoShort(ago(400 * 86400))).toBe('Nov 2025')
  })

  it('treats a future time as just now', () => {
    expect(formatAgoShort(ago(-60))).toBe('Just now')
  })
})
