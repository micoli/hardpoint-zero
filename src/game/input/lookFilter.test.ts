import { describe, expect, it } from 'vitest'
import { LookFilter } from './lookFilter'

describe('LookFilter', () => {
  it('passes movement through untouched without smoothing or acceleration', () => {
    expect(new LookFilter().apply(10, -4, 1 / 60)).toEqual([10, -4])
  })

  it('spreads a stroke over the next frames without losing it', () => {
    const filter = new LookFilter(0.5, 0)
    let total = filter.apply(100, 0, 1 / 60)[0]
    expect(total).toBe(50)
    for (let i = 0; i < 30; i++) total += filter.apply(0, 0, 1 / 60)[0]
    expect(total).toBeCloseTo(100)
  })

  it('turns faster on quick strokes', () => {
    const slow = new LookFilter(0, 1).apply(1, 0, 1 / 60)[0]
    const fast = new LookFilter(0, 1).apply(60, 0, 1 / 60)[0] / 60
    expect(fast).toBeGreaterThan(slow)
  })
})
