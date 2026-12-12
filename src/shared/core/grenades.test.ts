import { describe, expect, it } from 'vitest'
import { mapOf } from '../map/map'
import { FUSE_SECONDS, landingOf, launch, smokeBlocks, stepGrenade } from './grenades'
import type { Vec3 } from './vec'

const map = mapOf('saltworks')

const fly = (grenade: ReturnType<typeof launch>, seconds: number) => {
  let current = grenade
  for (let t = 0; t < seconds; t += 1 / 60) current = stepGrenade(current, map, 1 / 60)
  return current
}

describe('grenades', () => {
  it('fall to the ground and come to rest', () => {
    const grenade = fly({ ...launch(1, 'frag', 'a', [0, 1.5, 0], 0, 0, [0, 0, 0]), vel: [0, 0, 0] }, 3)
    expect(grenade.pos[1]).toBeGreaterThan(0)
    expect(grenade.pos[1]).toBeLessThan(0.2)
    expect(Math.hypot(...grenade.vel)).toBe(0)
  })

  it('fly forward along the aim and burn their fuse', () => {
    const start = launch(1, 'flash', 'a', [10, 1.6, 10], 0, 0, [0, 0, 0])
    const after = fly(start, 0.5)
    expect(after.pos[2]).toBeLessThan(start.pos[2] - 3)
    expect(after.fuse).toBeCloseTo(FUSE_SECONDS.flash - 0.5, 1)
  })

  it('are predicted to bounce back to the thrower from a wall right in front', () => {
    const eye: Vec3 = [0, 1.5, 28.5]
    const landing = landingOf(launch(1, 'frag', 'a', eye, Math.PI, 0, [0, 0, 0]), map)
    expect(Math.hypot(landing[0] - eye[0], landing[2] - eye[2])).toBeLessThan(7)
  })

  it('bounce off a wall instead of crossing it', () => {
    const wall = fly(launch(1, 'frag', 'a', [0, 1.5, 28], 0, 0, [0, 0, 0]), 2)
    expect(wall.pos[2]).toBeGreaterThan(-30)
    expect(Math.abs(wall.pos[2])).toBeLessThan(31)
  })
})

describe('smoke', () => {
  const cloud = [{ pos: [0, 0, 0] as Vec3 }]

  it('blocks a line of sight through it', () => {
    expect(smokeBlocks([-10, 1.6, 0], [10, 1.6, 0], cloud)).toBe(true)
  })

  it('lets a line of sight pass beside or short of it', () => {
    expect(smokeBlocks([-10, 1.6, 8], [10, 1.6, 8], cloud)).toBe(false)
    expect(smokeBlocks([-10, 1.6, 0], [-6, 1.6, 0], cloud)).toBe(false)
  })
})
