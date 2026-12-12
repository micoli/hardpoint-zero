import { describe, expect, it } from 'vitest'
import { MAX_PLAYERS } from '../core/config'
import { STEP_SECONDS } from '../core/movement'
import type { Vec3 } from '../core/vec'
import { World } from '../core/world'

const tick = (world: World, seconds: number) => {
  for (let t = 0; t < seconds; t += STEP_SECONDS) world.step(STEP_SECONDS)
}

const bots = (world: World) => world.roster().filter((player) => player.bot)

// The host and one bot, placed by hand.
const faceOff = (host: Vec3, bot: Vec3) => {
  const world = new World(1)
  world.add('host', 'A')
  world.configure({ bots: 1 })
  const a = world.player('host')!
  const b = bots(world)[0]!
  a.sim.body.pos = host
  b.sim.body.pos = bot
  a.protectedFor = 0
  b.protectedFor = 0
  return { world, a, b }
}

describe('bots', () => {
  it('fill the match up to the number asked for', () => {
    const world = new World(1)
    world.add('host', 'A')
    world.configure({ bots: 3 })
    expect(bots(world).map(({ name }) => name)).toEqual(['Alder', 'Brask', 'Cinder'])
    world.configure({ bots: 1 })
    expect(bots(world)).toHaveLength(1)
  })

  it('give their place up to a player joining a full match', () => {
    const world = new World(1)
    world.add('host', 'A')
    world.configure({ bots: 9 })
    expect(world.roster()).toHaveLength(MAX_PLAYERS)
    expect(world.add('player-1', 'B')).toBe(true)
    expect(world.roster()).toHaveLength(MAX_PLAYERS)
    expect(bots(world)).toHaveLength(8)
    world.disconnect('player-1')
    expect(bots(world)).toHaveLength(9)
  })

  it('never take over as host', () => {
    const world = new World(1)
    world.add('host', 'A')
    world.configure({ bots: 2 })
    expect(world.successor()).toBeNull()
    world.add('player-1', 'B')
    expect(world.successor()).toBe('player-1')
  })

  it('shoot an enemy in sight', () => {
    const { world, b } = faceOff([0, 0, 4], [0, 0, -4])
    b.yaw = Math.PI
    tick(world, 3)
    const hits = world.snapshotFor('host', 0).events.filter((event) => event.kind === 'hit' && event.target === 'host' && event.by === b.id)
    expect(hits.length).toBeGreaterThan(0)
  })

  it('do not shoot through a wall', () => {
    const { world, a, b } = faceOff([0, 0, 17], [0, 0, 11])
    b.yaw = Math.PI
    const shots: unknown[] = []
    for (let t = 0; t < 2; t += STEP_SECONDS) {
      world.step(STEP_SECONDS)
      shots.push(...world.snapshotFor('host', 0).events.filter((event) => event.kind === 'shot'))
      a.sim.body.pos = [0, 0, 17]
      b.sim.body.pos = [0, 0, 11]
    }
    expect(shots).toHaveLength(0)
  })

  it('walk somewhere when nobody is around', () => {
    const world = new World(3)
    world.configure({ bots: 1 })
    const bot = bots(world)[0]!
    const from: Vec3 = [...bot.sim.body.pos]
    tick(world, 6)
    expect(Math.hypot(bot.sim.body.pos[0] - from[0], bot.sim.body.pos[2] - from[2])).toBeGreaterThan(5)
  })
})
