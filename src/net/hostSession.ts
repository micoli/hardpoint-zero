import type { Cmd } from '../shared/core/cmd'
import { STEP_SECONDS } from '../shared/core/movement'
import type { Action } from '../shared/core/types'
import { cleanName, World } from '../shared/core/world'
import { packReplica } from './replicaPacking'
import type { HostControls, Session, SessionState } from './session'
import { startTicker } from './ticker'
import type { Arrival, Message, Replica, Seat, Transport } from './transport'

const HOST_ID = 'host'
const MAX_STEP_SECONDS = 0.1
const SNAPSHOT_EVERY_TICKS = 2
const REPLICA_EVERY_TICKS = 600
const REPLICA_GAP_TICKS = 12
const MAX_CMDS_PER_MESSAGE = 16

export type HostStart = Arrival | { replica: Replica; selfId: string }

export interface HostEvents {
  // Another host with a later epoch took over: this one stops and should become a guest.
  demoted?: (message: Extract<Message, { type: 'host' }>, from: string) => void
}

export class HostSession implements Session {
  readonly world: World
  readonly interpolationDelay = STEP_SECONDS * 2
  readonly controls: HostControls = {
    start: () => this.world.start(),
    backToLobby: () => this.world.backToLobby(),
    configure: (changes) => this.world.configure(changes),
  }
  private readonly selfId: string
  private readonly epoch: number
  private readonly guests = new Map<string, string>()
  // Seats stay on the host and its successor: knowing a token is enough to take a player's place.
  private readonly seats = new Map<string, Seat>()
  private readonly listeners = new Set<(state: SessionState) => void>()
  private readonly stopTicker: () => void
  // Last game event each peer was sent, so every event reaches everyone once.
  private readonly delivered = new Map<string, number>()
  private selfDelivered = 0
  private successorPeer: string | null = null
  private replicated = -1
  private replicatedAt = 0
  // One replica at a time keeps the latest from queuing behind stale ones.
  private replicaInFlight = false
  private ticks = 0
  private last = performance.now()
  private joined = 0

  constructor(
    private readonly transport: Transport,
    start: HostStart,
    private readonly events: HostEvents = {},
  ) {
    if ('replica' in start) {
      const { replica, selfId } = start
      this.world = World.restore(replica.world)
      this.selfId = selfId
      this.epoch = replica.epoch + 1
      this.joined = replica.joined
      replica.seats.forEach(([token, seat]) => this.seats.set(token, seat))
      this.world.holdPlacesBut(selfId)
      this.selfDelivered = this.world.lastEvent
    } else {
      this.world = new World()
      this.selfId = HOST_ID
      this.epoch = 0
      this.world.add(HOST_ID, start.name)
      this.seats.set(start.token, { id: HOST_ID, name: start.name })
    }
    this.world.host = this.selfId
    transport.listen({
      peerJoin: (peerId) => transport.send({ type: 'host', epoch: this.epoch }, peerId),
      peerLeave: (peerId) => this.drop(peerId),
      message: (message, from) => {
        if (message.type === 'host') return this.yieldTo(message, from)
        if (message.type === 'join') return this.join(from, message)
        const id = this.guests.get(from)
        if (!id) return
        if (message.type === 'cmds' && Array.isArray(message.cmds)) {
          return message.cmds.slice(-MAX_CMDS_PER_MESSAGE).forEach((cmd) => this.world.applyCmd(id, cmd))
        }
        if (message.type === 'action') this.actAs(id, message.action)
      },
    })
    if ('replica' in start) transport.send({ type: 'host', epoch: this.epoch })
    this.stopTicker = startTicker(STEP_SECONDS * 1000, () => this.tick())
  }

  subscribe(listener: (state: SessionState) => void) {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  sendCmds(cmds: Cmd[]): void {
    cmds.forEach((cmd) => this.world.applyCmd(this.selfId, cmd))
  }

  act(action: Action): void {
    this.actAs(this.selfId, action)
  }

  latency(): Promise<number | null> {
    return Promise.resolve(null)
  }

  leave() {
    this.stopTicker()
    return this.transport.leave()
  }

  private actAs(id: string, action: Action): void {
    if (action?.kind === 'buy') {
      this.world.buy(id, action.item)
      return
    }
    if (action?.kind === 'skin') {
      this.world.setSkin(id, action.skin)
      return
    }
    if (action?.kind !== 'rename') return
    const name = cleanName(action.name)
    if (!name) return
    this.world.rename(id, name)
    this.seats.forEach((seat) => {
      if (seat.id === id) seat.name = name
    })
  }

  private yieldTo(message: Extract<Message, { type: 'host' }>, from: string): void {
    if (message.epoch <= this.epoch) return
    this.stopTicker()
    this.events.demoted?.(message, from)
  }

  private join(peerId: string, { name, token }: Arrival): void {
    if (this.guests.has(peerId)) return
    const seat = this.seats.get(token)
    if (seat?.id === this.selfId) return
    if (seat && this.world.has(seat.id)) return this.reseat(peerId, seat.id)
    // A place lost for good still keeps its name, whatever the new device calls itself.
    const kept = seat?.name ?? String(name)
    const id = `player-${++this.joined}`
    if (!this.world.add(id, kept)) return void this.transport.send({ type: 'full' }, peerId)
    this.guests.set(peerId, id)
    this.seats.set(token, { id, name: kept })
    this.delivered.set(peerId, this.world.lastEvent)
  }

  private reseat(peerId: string, id: string): void {
    this.guests.forEach((seated, peer) => {
      if (seated !== id) return
      this.forget(peer)
      this.transport.send({ type: 'replaced' }, peer)
    })
    this.guests.set(peerId, id)
    this.delivered.set(peerId, this.world.lastEvent)
    this.world.reconnect(id)
  }

  private drop(peerId: string): void {
    const id = this.guests.get(peerId)
    if (!id) return
    this.forget(peerId)
    this.world.disconnect(id)
  }

  private forget(peerId: string): void {
    this.guests.delete(peerId)
    this.delivered.delete(peerId)
  }

  private publish(id: string, peerId: string): void {
    const snapshot = this.world.snapshotFor(id, this.delivered.get(peerId) ?? this.world.lastEvent)
    this.delivered.set(peerId, this.world.lastEvent)
    this.transport.send({ type: 'snapshot', snapshot, successor: this.successorPeer }, peerId)
  }

  private tick(): void {
    const now = performance.now()
    this.world.step(Math.min((now - this.last) / 1000, MAX_STEP_SECONDS))
    this.last = now
    this.ticks++
    this.replicate()
    if (this.ticks % SNAPSHOT_EVERY_TICKS === 0) this.guests.forEach((id, peerId) => this.publish(id, peerId))
    const snapshot = this.world.snapshotFor(this.selfId, this.selfDelivered)
    this.selfDelivered = this.world.lastEvent
    this.listeners.forEach((listener) => listener({ snapshot, error: null }))
  }

  // The successor always holds the game as of the last event, and at most a few seconds old.
  private replicate(): void {
    const successor = this.world.successor()
    const peer = [...this.guests].find(([, id]) => id === successor)?.[0] ?? null
    const changed = peer !== this.successorPeer
    this.successorPeer = peer
    if (!peer || this.replicaInFlight) return
    const age = this.ticks - this.replicatedAt
    const eventful = this.world.revision !== this.replicated && age >= REPLICA_GAP_TICKS
    if (!changed && !eventful && age < REPLICA_EVERY_TICKS) return
    this.replicated = this.world.revision
    this.replicatedAt = this.ticks
    const replica: Replica = { epoch: this.epoch, world: this.world.save(), seats: [...this.seats], joined: this.joined }
    this.replicaInFlight = true
    void packReplica(replica)
      .then((packed) => this.transport.send({ type: 'replica', packed }, peer))
      .finally(() => (this.replicaInFlight = false))
  }
}
