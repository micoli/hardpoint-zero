import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { World } from '../shared/core/world'
import type { Cmd } from '../shared/core/cmd'
import { HOST_GRACE_MS } from '@micoli/p2p-game'
import { GameSession } from './gameSession'
import { LocalHub } from './localHub'
import type { SessionState } from './session'

const ticks = vi.hoisted(() => new Set<() => void>())

vi.mock('@micoli/p2p-game/ticker', () => ({
  startTicker: (_: number, onTick: () => void) => {
    ticks.add(onTick)
    return () => ticks.delete(onTick)
  },
}))

vi.mock('@micoli/p2p-game/replicaPacking', () => ({
  packReplica: (replica: unknown) => Promise.resolve(JSON.stringify(replica)),
  unpackReplica: (packed: string) => Promise.resolve(JSON.parse(packed)),
}))

// A bit over one tick of the host, so the send rate lets an update through at each one.
const TICK_MS = 34

const tickOnce = () => {
  vi.advanceTimersByTime(TICK_MS)
  ticks.forEach((tick) => tick())
}

const flush = () => {
  vi.runAllTimers()
  tickOnce()
  tickOnce()
  vi.runAllTimers()
}

const settle = async () => {
  for (let i = 0; i < 10; i++) {
    await vi.advanceTimersByTimeAsync(TICK_MS)
    ticks.forEach((tick) => tick())
  }
  await vi.advanceTimersByTimeAsync(1)
}

const watch = (subscribe: (listener: (state: SessionState) => void) => unknown) => {
  const state: { current: SessionState } = { current: { snapshot: null, error: null } }
  subscribe((next) => (state.current = next))
  return state
}

const joinAs = (hub: LocalHub, peerId: string, token: string, name = 'Guest') => {
  const guest = GameSession.join(hub.connect(peerId), { name, token })
  return { guest, state: watch((listener) => guest.subscribe(listener)) }
}

const play = (hub: LocalHub, peerId: string, name: string, hosting = false) => {
  const transport = hub.connect(peerId)
  const arrival = { name, token: `${peerId}-token` }
  const session = hosting ? GameSession.host(transport, arrival) : GameSession.join(transport, arrival)
  return { session, state: watch((listener) => session.subscribe(listener)) }
}

// The host session is the one running the world.
const worldOf = (host: GameSession) => (host as unknown as { current: { game: { world: World } } }).current.game.world

const forward = (seq: number): Cmd => ({ seq, move: [0, 1], yaw: 0, pitch: 0, buttons: 0, slot: -1, view: 0 })

describe('sessions', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => {
    ticks.clear()
    vi.useRealTimers()
  })

  it('lets a guest join and then learn that the host left', () => {
    const hub = new LocalHub()
    const host = GameSession.host(hub.connect('host'), { name: 'Host', token: 'host-token' })
    const { state } = joinAs(hub, 'g1', 't1')
    flush()
    expect(state.current.snapshot?.roster).toHaveLength(2)
    host.leave()
    flush()
    expect(state.current.error).toBe('hostLeft')
  })

  it('runs the commands a guest sends and acknowledges them', () => {
    const hub = new LocalHub()
    const host = GameSession.host(hub.connect('host'), { name: 'Host', token: 'host-token' })
    const { guest, state } = joinAs(hub, 'g1', 't1')
    flush()
    const id = state.current.snapshot!.selfId
    const before = worldOf(host).player(id)!.sim.body.pos
    guest.sendInput([forward(1), forward(2), forward(3)])
    flush()
    expect(state.current.snapshot?.ack).toBe(3)
    expect(worldOf(host).player(id)!.sim.body.pos).not.toEqual(before)
  })

  it('delivers each game event to a guest once', () => {
    const hub = new LocalHub()
    GameSession.host(hub.connect('host'), { name: 'Host', token: 'host-token' })
    const { guest } = joinAs(hub, 'g1', 't1')
    const spawns: number[] = []
    guest.subscribe(({ snapshot }) => snapshot?.events.forEach((event) => event.kind === 'spawn' && spawns.push(event.id)))
    flush()
    flush()
    expect(new Set(spawns).size).toBe(spawns.length)
  })

  it('gives a returning guest their place back', () => {
    const hub = new LocalHub()
    const host = GameSession.host(hub.connect('host'), { name: 'Host', token: 'host-token' })
    const first = joinAs(hub, 'g1', 't1')
    flush()
    const id = first.state.current.snapshot!.selfId
    host.controls!.start()
    first.guest.leave()
    flush()
    const second = joinAs(hub, 'g2', 't1')
    flush()
    expect(second.state.current.snapshot?.selfId).toBe(id)
    expect(second.state.current.snapshot?.roster).toHaveLength(2)
  })

  it('lets the successor resume the match once the host stays away', async () => {
    const hub = new LocalHub()
    const host = play(hub, 'h', 'Host', true)
    const first = play(hub, 'a', 'Ann')
    const second = play(hub, 'b', 'Bob')
    await settle()
    host.session.controls!.start()
    await settle()
    hub.disconnect('h')
    await settle()
    expect(second.state.current.error).toBe('hostAway')
    await vi.advanceTimersByTimeAsync(HOST_GRACE_MS)
    await settle()
    await settle()
    expect(first.session.hosting).toBe(true)
    const snapshot = second.state.current.snapshot!
    expect(second.state.current.error).toBeNull()
    expect(snapshot.phase).toBe('playing')
    expect(snapshot.roster.find((p) => p.id === 'host')?.connected).toBe(false)
    expect(snapshot.roster.filter((p) => p.connected)).toHaveLength(2)
  })

  it('ends the game when the successor leaves along with the host', async () => {
    const hub = new LocalHub()
    const host = play(hub, 'h', 'Host', true)
    play(hub, 'a', 'Ann')
    const second = play(hub, 'b', 'Bob')
    await settle()
    host.session.controls!.start()
    await settle()
    hub.disconnect('a')
    hub.disconnect('h')
    await settle()
    await vi.advanceTimersByTimeAsync(HOST_GRACE_MS * 2)
    await settle()
    expect(second.state.current.error).toBe('hostLeft')
  })
})
