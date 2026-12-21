import { describe, expect, it } from 'vitest'
import { EMPTY_BURST, registerClick } from './designerSignature'

function clicks(times: Array<number>) {
  let burst = EMPTY_BURST
  return times.map((now) => {
    const result = registerClick(burst, now)
    burst = result.burst
    return result
  })
}

describe('registerClick', () => {
  it('lets only the first click of a burst navigate', () => {
    const results = clicks([0, 300, 600])
    expect(results.map((r) => r.followUp)).toEqual([false, true, true])
  })

  it('toggles on the seventh quick click, not before', () => {
    const results = clicks([0, 400, 800, 1200, 1600, 2000, 2400])
    expect(results.map((r) => r.toggle)).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
      true,
    ])
  })

  it('starts over after a pause, so a later click navigates again', () => {
    const results = clicks([0, 400, 800, 3000])
    expect(results[3].followUp).toBe(false)
    expect(results[3].burst.times).toEqual([3000])
  })

  it('needs all seven within five seconds', () => {
    // 900ms apart, five seconds only ever hold six clicks: never toggles.
    const slow = clicks([0, 900, 1800, 2700, 3600, 4500, 5400, 6300, 7200])
    expect(slow.some((r) => r.toggle)).toBe(false)
    // 800ms apart, the seventh lands at 4.8s.
    const quick = clicks([0, 800, 1600, 2400, 3200, 4000, 4800])
    expect(quick.at(-1)?.toggle).toBe(true)
  })

  it('counts afresh after a toggle, and the clicks after it still stay put', () => {
    const results = clicks([0, 300, 600, 900, 1200, 1500, 1800, 2100])
    expect(results[6].toggle).toBe(true)
    expect(results[7]).toMatchObject({ followUp: true, toggle: false })
    expect(results[7].burst.times).toEqual([2100])
  })
})
