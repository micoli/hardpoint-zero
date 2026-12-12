import { describe, expect, it } from 'vitest'
import { BUTTONS, type Cmd } from './cmd'
import { BUY_RADIUS, BUY_SECONDS, HELMET_PRICE, VEST_PRICE } from './config'
import { STEP_SECONDS } from './movement'
import { SLOT, WEAPONS } from './weapons'
import { World } from './world'

const cmd = (seq: number, changes: Partial<Cmd> = {}): Cmd => ({ seq, move: [0, 0], yaw: 0, pitch: 0, buttons: 0, slot: -1, view: 0, ...changes })

const tick = (world: World, seconds: number) => {
  for (let t = 0; t < seconds; t += STEP_SECONDS) world.step(STEP_SECONDS)
}

// A started match with two humans inside the warehouse, facing each other.
const match = (economy: boolean) => {
  const world = new World(1)
  world.add('host', 'A')
  world.add('player-1', 'B')
  world.configure({ economy, startMoney: 5000 })
  world.start()
  const a = world.player('host')!
  const b = world.player('player-1')!
  a.sim.body.pos = [0, 0, 4]
  b.sim.body.pos = [0, 0, -4]
  a.spawn = [0, 0, 4]
  b.spawn = [0, 0, -4]
  a.protectedFor = 0
  b.protectedFor = 0
  return { world, a, b }
}

describe('buying', () => {
  it('is free when weapons are free, and is remembered at the next spawn', () => {
    const { world, a } = match(false)
    expect(world.buy('host', 'longshot')).toBe(true)
    expect(a.money).toBe(5000)
    expect(a.sim.arms.loadout[SLOT.primary]).toBe('longshot')
    a.health = 1
    world.applyCmd('player-1', cmd(1))
    ;(world as unknown as { kill: (...args: unknown[]) => void }).kill(a, null, null, null)
    tick(world, 2)
    expect(a.alive).toBe(true)
    expect(a.sim.arms.loadout[SLOT.primary]).toBe('longshot')
  })

  it('costs money when the economy is on, and refuses what is too dear', () => {
    const { world, a } = match(true)
    expect(world.buy('host', 'rifle')).toBe(true)
    expect(a.money).toBe(5000 - WEAPONS.rifle.price)
    expect(world.buy('host', 'anvil')).toBe(false)
    expect(a.sim.arms.loadout[SLOT.primary]).toBe('rifle')
  })

  it('starts a life with a pistol and a knife only, and loses what was bought on death', () => {
    const { world, a } = match(true)
    expect(a.sim.arms.loadout).toEqual([null, 'pistol', 'knife', null, null, null])
    world.buy('host', 'rifle')
    world.buy('host', 'vest')
    ;(world as unknown as { kill: (...args: unknown[]) => void }).kill(a, null, null, null)
    tick(world, 2)
    expect(a.sim.arms.loadout[SLOT.primary]).toBeNull()
    expect(a.armor).toBe(0)
    expect(a.money).toBe(5000 - WEAPONS.rifle.price - VEST_PRICE)
  })

  it('only works near the spawn and for a while after it', () => {
    const { world, a } = match(true)
    a.sim.body.pos = [0, 0, 4 + BUY_RADIUS + 1]
    expect(world.buy('host', 'kestrel')).toBe(false)
    a.sim.body.pos = [0, 0, 4]
    tick(world, BUY_SECONDS + 1)
    expect(world.buy('host', 'kestrel')).toBe(false)
  })

  it('works anywhere in the warm-up', () => {
    const world = new World(1)
    world.add('host', 'A')
    const a = world.player('host')!
    a.sim.body.pos = [20, 0, 20]
    tick(world, BUY_SECONDS + 5)
    expect(world.buy('host', 'kestrel')).toBe(true)
  })

  it('refuses a second grenade of a kind, unknown items and the dead', () => {
    const { world, a } = match(false)
    expect(world.buy('host', 'frag')).toBe(true)
    expect(world.buy('host', 'frag')).toBe(false)
    expect(world.buy('host', 'nonsense' as never)).toBe(false)
    a.alive = false
    expect(world.buy('host', 'flash')).toBe(false)
  })

  it('sells a helmet and a vest once each', () => {
    const { world, a } = match(true)
    expect(world.buy('host', 'helmet')).toBe(true)
    expect(world.buy('host', 'helmet')).toBe(false)
    expect(world.buy('host', 'vest')).toBe(true)
    expect(a.money).toBe(5000 - HELMET_PRICE - VEST_PRICE)
  })
})

describe('earning', () => {
  it('pays the reward of the weapon that killed', () => {
    const { world, a, b } = match(true)
    world.buy('host', 'bulwark')
    b.health = 1
    a.yaw = 0
    a.sim.arms.slot = SLOT.primary
    a.sim.arms.draw = 0
    world.applyCmd('host', cmd(1, { yaw: 0, buttons: BUTTONS.fire, view: world.time }))
    expect(b.alive).toBe(false)
    expect(a.money).toBe(5000 - WEAPONS.bulwark.price + WEAPONS.bulwark.reward)
  })
})

describe('armor', () => {
  it('soaks half of a hit on the body, and a headshot only with a helmet', () => {
    const { world, a, b } = match(false)
    const hurt = (zone: 'body' | 'head') => (world as unknown as { damage: (...args: unknown[]) => void }).damage(b, 40, a, 'rifle', zone, [0, 0, 0])
    b.armor = 100
    hurt('body')
    expect(b.health).toBe(80)
    expect(b.armor).toBe(80)
    hurt('head')
    expect(b.health).toBe(40)
    b.helmet = true
    hurt('head')
    expect(b.health).toBe(20)
  })

  it('wears out', () => {
    const { world, a, b } = match(false)
    b.armor = 10
    ;(world as unknown as { damage: (...args: unknown[]) => void }).damage(b, 40, a, 'rifle', 'body', [0, 0, 0])
    expect(b.armor).toBe(0)
    expect(b.health).toBe(70)
  })
})

describe('grenades in play', () => {
  const throwFrom = (world: World, id: string, weapon: 'frag' | 'flash' | 'smoke') => {
    world.buy(id, weapon)
    world.player(id)!.sim.arms.draw = 0
    world.applyCmd(id, cmd(1, { yaw: id === 'host' ? 0 : Math.PI, buttons: BUTTONS.fire, view: world.time }))
  }

  it('hurts whoever stands near the blast, not behind cover', () => {
    const { world, a, b } = match(false)
    b.sim.body.pos = [0, 0, -4]
    a.sim.body.pos = [0, 0, 6]
    ;(world as unknown as { blast: (g: unknown) => void }).blast({ id: 1, weapon: 'frag', pos: [0, 0.1, -3], vel: [0, 0, 0], fuse: 0, owner: 'host' })
    expect(b.health).toBeLessThan(40)
    expect(a.health).toBe(100)
    const covered = world.player('player-1')!
    covered.health = 100
    covered.sim.body.pos = [0, 0, 15.5]
    ;(world as unknown as { blast: (g: unknown) => void }).blast({ id: 2, weapon: 'frag', pos: [0, 0.1, 12.5], vel: [0, 0, 0], fuse: 0, owner: 'host' })
    expect(covered.health).toBe(100)
  })

  it('blinds more when looking at the flash', () => {
    const { world, a, b } = match(false)
    a.sim.body.pos = [0, 0, 4]
    b.sim.body.pos = [0, 0, 4.4]
    a.yaw = 0
    b.yaw = Math.PI
    const flash = { id: 1, weapon: 'flash', pos: [0, 1, 0], vel: [0, 0, 0], fuse: 0, owner: 'host' }
    ;(world as unknown as { blast: (g: unknown) => void }).blast(flash)
    expect(a.blind).toBeGreaterThan(0)
    expect(b.blind).toBeGreaterThan(0)
    expect(a.blind).toBeGreaterThan(b.blind)
    tick(world, 6)
    expect(a.blind).toBe(0)
  })

  it('raises a cloud of smoke that fades', () => {
    const { world } = match(false)
    ;(world as unknown as { blast: (g: unknown) => void }).blast({ id: 1, weapon: 'smoke', pos: [5, 0, 5], vel: [0, 0, 0], fuse: 0, owner: 'host' })
    expect(world.snapshotFor('host', 0).smokes).toHaveLength(1)
    tick(world, 16)
    expect(world.snapshotFor('host', 0).smokes).toHaveLength(0)
  })

  it('flies from the thrower, bursts after its fuse and goes into the event feed', () => {
    const { world } = match(false)
    throwFrom(world, 'host', 'frag')
    expect(world.snapshotFor('host', 0).grenades).toHaveLength(1)
    tick(world, 2)
    const kinds = world.snapshotFor('host', 0).events.filter((event) => event.kind === 'throw' || event.kind === 'blast')
    expect(kinds.map((event) => event.kind)).toEqual(['throw', 'blast'])
    expect(world.snapshotFor('host', 0).grenades).toHaveLength(0)
  })

  it('survives a host migration', () => {
    const { world } = match(false)
    throwFrom(world, 'host', 'smoke')
    tick(world, 2.5)
    const copy = World.restore(world.save())
    expect(copy.snapshotFor('host', 0).smokes).toHaveLength(1)
  })
})
