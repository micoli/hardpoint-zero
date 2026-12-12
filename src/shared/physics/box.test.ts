import { describe, expect, it } from 'vitest'
import { raycast, rayBox } from './box'

const box = { min: [-1, 0, -1] as [number, number, number], max: [1, 2, 1] as [number, number, number] }

describe('rayBox', () => {
  it('hits the near face with its normal', () => {
    const hit = rayBox([0, 1, 5], [0, 0, -1], box, 100)
    expect(hit?.distance).toBeCloseTo(4)
    expect(hit?.normal).toEqual([0, 0, 1])
  })

  it('misses beside the box and beyond the range', () => {
    expect(rayBox([3, 1, 5], [0, 0, -1], box, 100)).toBeNull()
    expect(rayBox([0, 1, 5], [0, 0, -1], box, 3)).toBeNull()
  })

  it('keeps the nearest of several boxes', () => {
    const far = { min: [-1, 0, -11] as [number, number, number], max: [1, 2, -9] as [number, number, number] }
    expect(raycast([0, 1, 5], [0, 0, -1], [far, box], 100)?.distance).toBeCloseTo(4)
  })
})
