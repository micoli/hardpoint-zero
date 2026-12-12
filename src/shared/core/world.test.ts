import { describe, expect, it } from 'vitest'
import { BUTTONS, type Cmd } from './cmd'
import { STEP_SECONDS } from './movement'
import { World } from './world'

const cmd = (seq: number, changes: Partial<Cmd> = {}): Cmd => ({ seq, move: [0, 0], yaw: 0, pitch: 0, buttons: 0, slot: -1, view: 0, ...changes })

// Two players facing each other eight metres apart inside the warehouse.
const duel = () => {
  const world = new World()
  world.add('host', 'A')
  world.add('player-1', 'B')
  const a = world.player('host')!
  const b = world.player('player-1')!
  a.sim.body.pos = [0, 0, 4]
  b.sim.body.pos = [0, 0, -4]
  a.protectedFor = 0
  b.protectedFor = 0
  return { world, a, b }
}

const tick = (world: World, seconds: number) => {
  for (let t = 0; t < seconds; t += STEP_SECONDS) world.step(STEP_SECONDS)
}

describe('World', () => {
  it('spawns players apart on the map spawns', () => {
    const world = new World()
    world.add('host', 'A')
    world.add('player-1', 'B')
    const [a, b] = [world.player('host')!, world.player('player-1')!]
    expect(a.alive && b.alive).toBe(true)
    expect(a.sim.body.pos).not.toEqual(b.sim.body.pos)
  })

  it('kills with a headshot and counts it during a match', () => {
    const { world, a, b } = duel()
    world.start()
    a.sim.body.pos = [0, 0, 4]
    b.sim.body.pos = [0, 0, -4]
    a.protectedFor = 0
    b.protectedFor = 0
    world.applyCmd('host', cmd(1, { buttons: BUTTONS.fire, pitch: Math.atan2(0, 10) }))
    expect(b.alive).toBe(false)
    expect(a.kills).toBe(1)
    expect(b.deaths).toBe(1)
    const snapshot = world.snapshotFor('host', 0)
    expect(snapshot.events.some((event) => event.kind === 'kill' && event.victim === 'player-1')).toBe(true)
  })

  it('does not count kills in the lobby', () => {
    const { world, a, b } = duel()
    world.applyCmd('host', cmd(1, { buttons: BUTTONS.fire }))
    expect(b.alive).toBe(false)
    expect(a.kills).toBe(0)
  })

  it('respawns the dead after a delay', () => {
    const { world, b } = duel()
    world.applyCmd('host', cmd(1, { buttons: BUTTONS.fire }))
    expect(b.alive).toBe(false)
    tick(world, 2)
    expect(b.alive).toBe(true)
  })

  it('protects a player who just spawned', () => {
    const { world, b } = duel()
    b.protectedFor = 1
    world.applyCmd('host', cmd(1, { buttons: BUTTONS.fire }))
    expect(b.health).toBe(100)
  })

  it('judges a shot where the shooter saw the target', () => {
    const { world, b } = duel()
    tick(world, 0.2)
    const seen = world.time
    b.sim.body.pos = [3, 0, -4]
    tick(world, 0.1)
    world.applyCmd('host', cmd(1, { buttons: BUTTONS.fire, view: seen }))
    expect(b.health).toBeLessThan(100)
  })

  it('ends the match at the kill limit', () => {
    const { world, a, b } = duel()
    world.configure({ killLimit: 10 })
    world.start()
    for (let i = 0; i < 10; i++) {
      a.sim.body.pos = [0, 0, 4]
      b.sim.body.pos = [0, 0, -4]
      b.protectedFor = 0
      b.alive = true
      b.health = 1
      world.applyCmd('host', cmd(i * 100 + 1, { buttons: BUTTONS.fire }))
      for (let seq = 2; seq < 40; seq++) {
        world.step(STEP_SECONDS)
        world.applyCmd('host', cmd(i * 100 + seq))
      }
    }
    expect(world.phase).toBe('ended')
    expect(world.winner).toBe('host')
  })

  it('ends the match when time runs out', () => {
    const world = new World()
    world.add('host', 'A')
    world.configure({ minutes: 5 })
    world.start()
    tick(world, 5 * 60 + 1)
    expect(world.phase).toBe('ended')
  })

  it('ignores replayed and malformed commands', () => {
    const { world, a } = duel()
    world.applyCmd('host', cmd(5, { move: [0, 1] }))
    const z = a.sim.body.pos[2]
    world.applyCmd('host', cmd(5, { move: [0, 1] }))
    world.applyCmd('host', { seq: 'x' })
    expect(a.sim.body.pos[2]).toBe(z)
  })

  it('limits how many commands a player runs', () => {
    const { world, a } = duel()
    for (let seq = 1; seq <= 100; seq++) world.applyCmd('host', cmd(seq, { move: [0, 1] }))
    expect(a.sim.body.pos[2]).toBeGreaterThan(4 - 1.5)
  })

  it('survives a save and restore', () => {
    const { world } = duel()
    world.start()
    const restored = World.restore(structuredClone(world.save()))
    expect(restored.phase).toBe('playing')
    expect(restored.roster().map((player) => player.id)).toEqual(['host', 'player-1'])
  })

  it('names the first guest still here as successor', () => {
    const { world } = duel()
    world.add('player-2', 'C')
    expect(world.successor()).toBe('player-1')
    world.start()
    world.disconnect('player-1')
    expect(world.successor()).toBe('player-2')
  })

  it('tells guests the host resumed', () => {
    const { world } = duel()
    const before = world.snapshotFor('player-1', 0).resumes
    world.resume()
    expect(world.snapshotFor('player-1', 0).resumes).toBe(before + 1)
  })
})
