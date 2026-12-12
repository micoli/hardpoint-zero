import { describe, expect, it } from 'vitest'
import type { GameMap } from '../map/map'
import type { Cmd } from './cmd'
import { BUTTONS } from './cmd'
import { move, RUN_SPEED, spawnBody, WALK_SPEED, type Body } from './movement'

const flat: GameMap = {
  id: 'test',
  name: 'Test',
  modes: ['deathmatch'],
  sky: '#000',
  ground: '#000',
  blocks: [
    { min: [-50, -1, -50], max: [50, 0, 50], material: 'sand' },
    { min: [-5, 0, -10], max: [5, 3, -9], material: 'brick' },
    { min: [-5, 0, 4], max: [5, 0.3, 5], material: 'concrete' },
    { min: [-5, 0, 7], max: [5, 1, 8], material: 'concrete' },
  ],
  props: [],
  spawns: [{ at: [0, 0, 0], yaw: 0 }],
}

const cmd = (changes: Partial<Cmd> = {}): Cmd => ({ seq: 1, move: [0, 0], yaw: 0, pitch: 0, buttons: 0, slot: -1, view: 0, ...changes })

const run = (body: Body, steps: number, command: Partial<Cmd>) => {
  let current = body
  for (let i = 0; i < steps; i++) current = move(current, cmd(command), flat).body
  return current
}

describe('move', () => {
  it('reaches running speed forward along -Z', () => {
    const body = run(spawnBody([0, 0, 0]), 60, { move: [0, 1] })
    expect(Math.hypot(body.vel[0], body.vel[2])).toBeCloseTo(RUN_SPEED)
    expect(body.pos[2]).toBeLessThan(-4)
    expect(body.pos[0]).toBeCloseTo(0)
  })

  it('walks slower', () => {
    const body = run(spawnBody([0, 0, 0]), 60, { move: [0, 1], buttons: BUTTONS.walk })
    expect(Math.hypot(body.vel[0], body.vel[2])).toBeCloseTo(WALK_SPEED)
  })

  it('stops at a wall', () => {
    const body = run(spawnBody([0, 0, 0]), 240, { move: [0, 1] })
    expect(body.pos[2]).toBeGreaterThan(-9)
    expect(body.pos[2]).toBeCloseTo(-9 + 0.35, 2)
  })

  it('climbs a low step but not a high ledge', () => {
    let body = spawnBody([0, 0, 0])
    let highest = 0
    for (let i = 0; i < 180; i++) {
      body = move(body, cmd({ move: [0, -1] }), flat).body
      highest = Math.max(highest, body.pos[1])
    }
    expect(highest).toBeCloseTo(0.3, 2)
    expect(body.pos[2]).toBeLessThan(7)
  })

  it('jumps once per press and lands back', () => {
    const start = spawnBody([0, 0, 0])
    const up = run(start, 10, { buttons: BUTTONS.jump })
    expect(up.pos[1]).toBeGreaterThan(0.5)
    const down = run(up, 90, { buttons: BUTTONS.jump })
    expect(down.onGround).toBe(true)
    expect(down.pos[1]).toBeCloseTo(0, 2)
    expect(run(down, 10, { buttons: BUTTONS.jump }).pos[1]).toBeCloseTo(0, 2)
  })

  it('crouches and stands up again', () => {
    const crouched = run(spawnBody([0, 0, 0]), 1, { buttons: BUTTONS.crouch })
    expect(crouched.crouched).toBe(true)
    expect(run(crouched, 1, {}).crouched).toBe(false)
  })

  it('hurts after a long fall', () => {
    let body = spawnBody([0, 12, 20])
    body = { ...body, onGround: false }
    let damage = 0
    for (let i = 0; i < 120; i++) {
      const result = move(body, cmd(), flat)
      body = result.body
      damage += result.fallDamage
    }
    expect(damage).toBeGreaterThan(0)
  })
})
