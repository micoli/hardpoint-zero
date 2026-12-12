import { describe, expect, it } from 'vitest'
import type { PlayerView } from '../shared/core/types'
import { Interpolator } from './interpolation'

const view = (x: number, yaw = 0): PlayerView => ({ id: 'a', pos: [x, 0, 0], yaw, pitch: 0, crouched: false, alive: true, weapon: 'rifle', speed: 0 })

describe('Interpolator', () => {
  it('blends positions between the snapshots around the time', () => {
    const interpolator = new Interpolator()
    interpolator.push(1, [view(0)])
    interpolator.push(2, [view(2)])
    expect(interpolator.sample(1.5)[0]!.pos[0]).toBeCloseTo(1)
  })

  it('turns the short way round', () => {
    const interpolator = new Interpolator()
    interpolator.push(1, [view(0, Math.PI - 0.1)])
    interpolator.push(2, [view(0, -Math.PI + 0.1)])
    expect(Math.abs(interpolator.sample(1.5)[0]!.yaw)).toBeCloseTo(Math.PI)
  })

  it('jumps rather than slides on a respawn', () => {
    const interpolator = new Interpolator()
    interpolator.push(1, [view(0)])
    interpolator.push(2, [view(20)])
    expect(interpolator.sample(1.7)[0]!.pos[0]).toBe(20)
  })
})
