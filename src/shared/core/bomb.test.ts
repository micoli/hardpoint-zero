import { describe, expect, it } from 'vitest'
import { STEP_SECONDS } from './movement'
import { BUTTONS, type Cmd } from './cmd'
import { PLANT_SECONDS, FUSE_SECONDS, DEFUSE_SECONDS, DEFUSE_KIT_SECONDS } from './bomb'
import { World, type Player } from './world'
import type { Vec3 } from './vec'

const tick = (world: World, seconds: number) => {
  for (let t = 0; t < seconds; t += STEP_SECONDS) world.step(STEP_SECONDS)
}

const hold = (world: World, player: Player, seconds: number) => {
  for (let t = 0; t < seconds; t += STEP_SECONDS) {
    const cmd: Cmd = { seq: player.ack + 1, move: [0, 0], yaw: 0, pitch: 0, buttons: BUTTONS.use, slot: -1, view: world.time }
    world.applyCmd(player.id, cmd)
    world.step(STEP_SECONDS)
  }
}

// One human on each side, in a bomb match.
const match = () => {
  const world = new World(3)
  world.add('host', 'A')
  world.add('guest', 'B')
  world.configure({ mode: 'bomb', rounds: 2 })
  world.start()
  const [a, b] = ['host', 'guest'].map((id) => world.player(id)!)
  const [vanguard, syndicate] = a!.team === 'vanguard' ? [a!, b!] : [b!, a!]
  vanguard.protectedFor = 0
  syndicate.protectedFor = 0
  return { world, vanguard, syndicate }
}

const bombOf = (world: World) => {
  const objective = world.snapshotFor('host', 0).objective
  if (objective?.kind !== 'bomb') throw new Error('no bomb in play')
  return objective
}

const siteOf = (world: World): Vec3 => world.map.sites![0]!.at

describe('bomb defusal', () => {
  it('splits players into teams and gives the bomb to the vanguard', () => {
    const { world, vanguard, syndicate } = match()
    expect(vanguard.team).toBe('vanguard')
    expect(syndicate.team).toBe('syndicate')
    expect(world.snapshotFor('host', 0).objective).toMatchObject({ kind: 'bomb', state: 'carried', carrier: vanguard.id })
  })

  it('plants only on a site, after holding the use key long enough', () => {
    const { world, vanguard } = match()
    hold(world, vanguard, PLANT_SECONDS + 0.5)
    expect(world.snapshotFor(vanguard.id, 0).objective).toMatchObject({ state: 'carried' })
    vanguard.sim.body.pos = [...siteOf(world)]
    vanguard.sim.body.vel = [0, 0, 0]
    hold(world, vanguard, PLANT_SECONDS - 1)
    expect(world.snapshotFor(vanguard.id, 0).objective).toMatchObject({ state: 'carried' })
    hold(world, vanguard, 1.2)
    expect(world.snapshotFor(vanguard.id, 0).objective).toMatchObject({ state: 'planted', site: 'A' })
  })

  it('explodes after the fuse and gives the round to the vanguard', () => {
    const { world, vanguard, syndicate } = match()
    vanguard.sim.body.pos = [...siteOf(world)]
    hold(world, vanguard, PLANT_SECONDS + 0.3)
    syndicate.sim.body.pos = [-28, 0, 28]
    tick(world, FUSE_SECONDS + 1)
    expect(world.round).toMatchObject({ number: 1, stage: 'over', winner: 'vanguard', reason: 'exploded' })
    expect(world.scores.vanguard).toBe(1)
  })

  it('is defused in half the time with a kit, and gives the round to the syndicate', () => {
    for (const [kit, seconds] of [[false, DEFUSE_SECONDS], [true, DEFUSE_KIT_SECONDS]] as const) {
      const { world, vanguard, syndicate } = match()
      vanguard.sim.body.pos = [...siteOf(world)]
      hold(world, vanguard, PLANT_SECONDS + 0.3)
      vanguard.sim.body.pos = [-28, 0, -28]
      syndicate.defuser = kit
      syndicate.sim.body.pos = [...bombOf(world).pos]
      syndicate.sim.body.vel = [0, 0, 0]
      hold(world, syndicate, seconds - 1)
      expect(world.round?.stage).toBe('live')
      hold(world, syndicate, 1.2)
      expect(world.round).toMatchObject({ stage: 'over', winner: 'syndicate', reason: 'defused' })
    }
  })

  it('drops the bomb where its carrier dies, and another vanguard player takes it up', () => {
    const { world, vanguard } = match()
    vanguard.sim.body.pos = [-10, 0, -10]
    vanguard.health = 1
    world.configure({})
    ;(world as unknown as { damage: (...args: unknown[]) => void }).damage(vanguard, 50, null, null, 'body', [0, 0, 0])
    const dropped = bombOf(world)
    expect(dropped).toMatchObject({ state: 'dropped', carrier: null })
    expect(dropped.pos[0]).toBeCloseTo(-10)
  })

  it('gives the round to the syndicate when time runs out without a plant', () => {
    const { world } = match()
    tick(world, 116)
    expect(world.round).toMatchObject({ stage: 'over', winner: 'syndicate', reason: 'time' })
  })

  it('starts the next round after a pause', () => {
    const { world } = match()
    tick(world, 116)
    expect(world.round?.stage).toBe('over')
    tick(world, 6)
    expect(world.round).toMatchObject({ number: 2, stage: 'live' })
  })

  it('swaps sides once the rounds to win have been played, scores following', () => {
    const { world, vanguard, syndicate } = match()
    tick(world, 116 + 6)
    syndicate.alive = false
    tick(world, 1)
    expect(world.scores).toEqual({ vanguard: 1, syndicate: 1 })
    tick(world, 6)
    expect(world.round).toMatchObject({ number: 3, stage: 'live' })
    expect([vanguard.team, syndicate.team]).toEqual(['syndicate', 'vanguard'])
  })

  it('ends the match on the winning score', () => {
    const { world } = match()
    tick(world, 116 + 6 + 116)
    expect(world.phase).toBe('ended')
    expect(world.winnerTeam).toBe('syndicate')
  })

  it('does not hurt teammates unless friendly fire is on', () => {
    const world = new World(3)
    world.add('host', 'A')
    world.add('guest', 'B')
    world.add('third', 'C')
    world.configure({ mode: 'bomb' })
    world.start()
    const mates = world.roster().filter((player) => player.team === world.player('host')!.team)
    const [shooter, mate] = mates as [Player, Player]
    mate.protectedFor = 0
    const hurt = () => (world as unknown as { damage: (...args: unknown[]) => void }).damage(mate, 30, shooter, 'rifle', 'body', [0, 0, 0])
    hurt()
    expect(mate.health).toBe(100)
    world.configure({ friendlyFire: true })
    world.settings = { ...world.settings, friendlyFire: true }
    hurt()
    expect(mate.health).toBeLessThan(100)
  })
})
