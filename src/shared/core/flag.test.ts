import { describe, expect, it } from 'vitest'
import { CAPTURE_LIMIT, FLAG_RESPAWN_SECONDS, FLAG_RETURN_SECONDS } from './flags'
import { STEP_SECONDS } from './movement'
import type { FlagView } from './types'
import type { Vec3 } from './vec'
import { World, type Player } from './world'

const tick = (world: World, seconds: number) => {
  for (let t = 0; t < seconds; t += STEP_SECONDS) world.step(STEP_SECONDS)
}

const flagsOf = (world: World): Record<string, FlagView> => {
  const objective = world.snapshotFor('host', 0).objective
  if (objective?.kind !== 'flag') throw new Error('no flag in play')
  return Object.fromEntries(objective.flags.map((flag) => [flag.team, flag]))
}

const match = () => {
  const world = new World(9)
  world.add('host', 'A')
  world.add('guest', 'B')
  world.configure({ mode: 'flag', minutes: 5 })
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

const kill = (world: World, player: Player) => (world as unknown as { kill: (...args: unknown[]) => void }).kill(player, null, null, null)

describe('capture the flag', () => {
  it('starts with both flags at home and everybody alive', () => {
    const { world, vanguard, syndicate } = match()
    expect(Object.values(flagsOf(world)).map(({ state }) => state)).toEqual(['home', 'home'])
    expect([vanguard.alive, syndicate.alive]).toEqual([true, true])
  })

  it('is taken by an enemy who touches it, and followed by the carrier', () => {
    const { world, vanguard } = match()
    standAt(vanguard, flagsOf(world).syndicate!.pos)
    tick(world, 0.1)
    expect(flagsOf(world).syndicate).toMatchObject({ state: 'carried', carrier: vanguard.id })
    standAt(vanguard, [0, 0, 0])
    tick(world, 0.1)
    expect(flagsOf(world).syndicate!.pos).toEqual([0, 0, 0])
  })

  it('is not taken by its own team', () => {
    const { world, syndicate } = match()
    standAt(syndicate, flagsOf(world).syndicate!.pos)
    tick(world, 0.2)
    expect(flagsOf(world).syndicate!.state).toBe('home')
  })

  it('is captured at the carrier’s own base when their flag is at home', () => {
    const { world, vanguard } = match()
    standAt(vanguard, flagsOf(world).syndicate!.pos)
    tick(world, 0.1)
    standAt(vanguard, flagsOf(world).vanguard!.pos)
    tick(world, 0.1)
    expect(world.scores).toEqual({ vanguard: 1, syndicate: 0 })
    expect(flagsOf(world).syndicate!.state).toBe('home')
  })

  it('cannot be captured while the carrier’s own flag is away', () => {
    const { world, vanguard, syndicate } = match()
    standAt(syndicate, flagsOf(world).vanguard!.pos)
    tick(world, 0.1)
    standAt(vanguard, flagsOf(world).syndicate!.pos)
    tick(world, 0.1)
    standAt(vanguard, world.map.flags!.vanguard!)
    tick(world, 0.1)
    expect(world.scores.vanguard).toBe(0)
  })

  it('drops where its carrier dies, is returned by a touch of its team, or after a while', () => {
    const { world, vanguard, syndicate } = match()
    standAt(vanguard, flagsOf(world).syndicate!.pos)
    tick(world, 0.1)
    standAt(vanguard, [-5, 0, 5])
    tick(world, 0.1)
    kill(world, vanguard)
    expect(flagsOf(world).syndicate).toMatchObject({ state: 'dropped', pos: [-5, 0, 5] })
    standAt(syndicate, [-5, 0, 5])
    tick(world, 0.1)
    expect(flagsOf(world).syndicate!.state).toBe('home')

    vanguard.alive = true
    standAt(vanguard, flagsOf(world).syndicate!.pos)
    tick(world, 0.1)
    standAt(vanguard, [-5, 0, 5])
    tick(world, 0.1)
    kill(world, vanguard)
    standAt(syndicate, [28, 0, -28])
    tick(world, FLAG_RETURN_SECONDS + 1)
    expect(flagsOf(world).syndicate!.state).toBe('home')
  })

  it('makes the dead wait five seconds', () => {
    const { world, vanguard } = match()
    kill(world, vanguard)
    tick(world, FLAG_RESPAWN_SECONDS - 0.5)
    expect(vanguard.alive).toBe(false)
    tick(world, 1)
    expect(vanguard.alive).toBe(true)
  })

  it('ends on the capture limit, and by score when time is up', () => {
    const { world, vanguard } = match()
    for (let i = 0; i < CAPTURE_LIMIT; i++) {
      standAt(vanguard, world.map.flags!.syndicate!)
      tick(world, 0.1)
      standAt(vanguard, world.map.flags!.vanguard!)
      tick(world, 0.1)
    }
    expect(world.phase).toBe('ended')
    expect(world.winnerTeam).toBe('vanguard')

    const timed = match()
    standAt(timed.syndicate, timed.world.map.flags!.vanguard!)
    tick(timed.world, 0.1)
    standAt(timed.syndicate, timed.world.map.flags!.syndicate!)
    tick(timed.world, 0.1)
    timed.vanguard.alive = false
    timed.vanguard.respawnIn = 1e6
    tick(timed.world, 5 * 60 + 1)
    expect(timed.world.winnerTeam).toBe('syndicate')
  })
})
