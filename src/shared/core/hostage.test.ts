import { describe, expect, it } from 'vitest'
import { BUTTONS, type Cmd } from './cmd'
import { HOSTAGE_USE_SECONDS } from './hostages'
import { STEP_SECONDS } from './movement'
import type { Vec3 } from './vec'
import { World, type Player } from './world'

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

const hostagesOf = (world: World) => {
  const objective = world.snapshotFor('host', 0).objective
  if (objective?.kind !== 'hostage') throw new Error('no hostage in play')
  return objective.hostages
}

const match = (economy = false) => {
  const world = new World(5)
  world.add('host', 'A')
  world.add('guest', 'B')
  world.configure({ mode: 'hostage', rounds: 2, economy })
  world.start()
  const [a, b] = ['host', 'guest'].map((id) => world.player(id)!)
  const [vanguard, syndicate] = a!.team === 'vanguard' ? [a!, b!] : [b!, a!]
  vanguard.protectedFor = 0
  syndicate.protectedFor = 0
  return { world, vanguard, syndicate }
}

const standAt = (player: Player, at: Vec3) => {
  player.sim.body.pos = [...at]
  player.sim.body.vel = [0, 0, 0]
}

describe('hostage rescue', () => {
  it('places two to four hostages each round', () => {
    const { world } = match()
    expect(hostagesOf(world).length).toBeGreaterThanOrEqual(2)
    expect(hostagesOf(world).length).toBeLessThanOrEqual(4)
    expect(hostagesOf(world).every(({ state }) => state === 'free')).toBe(true)
  })

  it('is taken by a vanguard player who holds the use key beside it, not by the syndicate', () => {
    const { world, vanguard, syndicate } = match()
    const target = hostagesOf(world)[0]!
    standAt(syndicate, target.pos)
    hold(world, syndicate, HOSTAGE_USE_SECONDS + 0.5)
    expect(hostagesOf(world)[0]!.state).toBe('free')
    syndicate.sim.body.pos = [-28, 0, 28]
    standAt(vanguard, target.pos)
    hold(world, vanguard, HOSTAGE_USE_SECONDS - 0.4)
    expect(hostagesOf(world)[0]!.state).toBe('free')
    hold(world, vanguard, 0.6)
    expect(hostagesOf(world)[0]).toMatchObject({ state: 'led', leader: vanguard.id })
  })

  it('follows its leader and is rescued in a rescue zone, which wins the round', () => {
    const { world, vanguard, syndicate } = match()
    syndicate.sim.body.pos = [-28, 0, 28]
    const target = hostagesOf(world)[0]!
    standAt(vanguard, target.pos)
    hold(world, vanguard, HOSTAGE_USE_SECONDS + 0.2)
    const zone = world.map.rescueZones![0]!
    const path: Vec3[] = [[target.pos[0] - 4, 0, target.pos[2]], zone.at]
    path.forEach((point) => {
      const from = [...vanguard.sim.body.pos]
      for (let i = 1; i <= 40; i++) {
        vanguard.sim.body.pos = [from[0]! + ((point[0] - from[0]!) * i) / 40, 0, from[2]! + ((point[2] - from[2]!) * i) / 40]
        tick(world, 0.25)
      }
    })
    for (let i = 0; i < 120 && world.round?.stage === 'live'; i++) tick(world, 0.25)
    expect(world.round).toMatchObject({ stage: 'over', winner: 'vanguard', reason: 'rescued' })
  })

  it('is lost by its leader dying, and can be taken again', () => {
    const { world, vanguard } = match()
    const target = hostagesOf(world)[0]!
    standAt(vanguard, target.pos)
    hold(world, vanguard, HOSTAGE_USE_SECONDS + 0.2)
    ;(world as unknown as { kill: (...args: unknown[]) => void }).kill(vanguard, null, null, null)
    tick(world, 0.1)
    expect(hostagesOf(world)[0]!.state).toBe('free')
  })

  it('can be shot, which costs the shooter money when weapons are paid for', () => {
    const { world, vanguard } = match(true)
    vanguard.money = 3000
    const target = hostagesOf(world)[0]!
    ;(world as unknown as { hurtHostage: (...args: unknown[]) => void }).hurtHostage(vanguard, `hostage-${target.id}`, 150, 'body', [0, 0, 0])
    expect(hostagesOf(world)[0]!.state).toBe('dead')
    expect(vanguard.money).toBe(2000)
  })

  it('gives the round to the syndicate on time or when the vanguard is wiped out', () => {
    const { world, vanguard } = match()
    vanguard.alive = false
    tick(world, 0.1)
    expect(world.round).toMatchObject({ winner: 'syndicate', reason: 'eliminated' })
    const timed = match().world
    tick(timed, 116)
    expect(timed.round).toMatchObject({ winner: 'syndicate', reason: 'time' })
  })

  it('exposes hostages to every snapshot as unarmed bodies, and restores them', () => {
    const { world } = match()
    const views = world.snapshotFor('host', 0).players.filter((view) => view.hostage)
    expect(views).toHaveLength(hostagesOf(world).length)
    const restored = World.restore(world.save())
    expect(restored.snapshotFor('host', 0).objective).toEqual(world.snapshotFor('host', 0).objective)
  })
})
