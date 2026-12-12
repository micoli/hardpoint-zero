import type { Cmd } from '../shared/core/cmd'
import type { Action } from '../shared/core/types'
import { unpackReplica } from './replicaPacking'
import type { Session, SessionState } from './session'
import type { Arrival, Replica, Transport } from './transport'

export const HOST_GRACE_MS = 10_000
// Two snapshots' worth: the next one is nearly always there before it is needed.
const INTERPOLATION_DELAY = 0.1

export interface GuestEvents {
  // The host stayed unreachable and this guest is its successor: it should resume the game as host.
  promoted?: (replica: Replica, selfId: string) => void
}

export class GuestSession implements Session {
  readonly interpolationDelay = INTERPOLATION_DELAY
  private hostId: string | null = null
  private epoch = 0
  private selfPeer: string | null = null
  private successorPeer: string | null = null
  private replica: Replica | null = null
  private unpacking = 0
  private timer: ReturnType<typeof setTimeout> | undefined
  private state: SessionState = { snapshot: null, error: null }
  private readonly listeners = new Set<(state: SessionState) => void>()

  constructor(
    private readonly transport: Transport,
    arrival: Arrival,
    private readonly events: GuestEvents = {},
  ) {
    void transport.selfId().then((peerId) => (this.selfPeer = peerId))
    transport.listen({
      peerJoin: () => {},
      peerLeave: (peerId) => {
        if (peerId === this.hostId) return this.hostAway()
        if (peerId !== this.successorPeer) return
        this.successorPeer = null
        if (!this.hostId) this.lost()
      },
      message: (message, from) => {
        if (message.type === 'host') {
          if (message.epoch < this.epoch) return
          this.epoch = message.epoch
          this.hostId = from
          clearTimeout(this.timer)
          if (this.state.error === 'hostAway') this.publish({ ...this.state, error: null })
          return transport.send({ type: 'join', ...arrival }, from)
        }
        if (from !== this.hostId) return
        if (message.type === 'full') return this.publish({ snapshot: null, error: 'full' })
        if (message.type === 'replaced') return this.publish({ snapshot: null, error: 'replaced' })
        if (message.type === 'replica') return this.keep(message.packed)
        if (message.type === 'snapshot') {
          this.successorPeer = message.successor
          this.publish({ snapshot: message.snapshot, error: null })
        }
      },
    })
  }

  subscribe(listener: (state: SessionState) => void) {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  sendCmds(cmds: Cmd[]): void {
    if (!this.hostId || cmds.length === 0) return
    this.transport.send({ type: 'cmds', cmds }, this.hostId)
  }

  act(action: Action): void {
    if (!this.hostId) return
    this.transport.send({ type: 'action', action }, this.hostId)
  }

  latency(): Promise<number | null> {
    if (!this.hostId || !this.transport.ping) return Promise.resolve(null)
    return this.transport.ping(this.hostId).catch(() => null)
  }

  leave() {
    clearTimeout(this.timer)
    return this.transport.leave()
  }

  // Replicas unpack out of order; only the latest one received is kept.
  private keep(packed: string): void {
    const order = ++this.unpacking
    void unpackReplica(packed).then((replica) => {
      if (order === this.unpacking) this.replica = replica
    })
  }

  // The game freezes for everyone while the host may still come back.
  private hostAway(): void {
    this.hostId = null
    if (!this.successorPeer) return this.lost()
    this.publish({ ...this.state, error: 'hostAway' })
    this.timer = setTimeout(() => this.takeOver(), HOST_GRACE_MS)
  }

  private takeOver(): void {
    const selfId = this.state.snapshot?.selfId
    if (this.successorPeer !== this.selfPeer || !this.replica || !selfId) {
      this.timer = setTimeout(() => this.lost(), HOST_GRACE_MS)
      return
    }
    this.events.promoted?.(this.replica, selfId)
  }

  private lost(): void {
    clearTimeout(this.timer)
    this.publish({ ...this.state, error: 'hostLeft' })
  }

  private publish(state: SessionState): void {
    this.state = state
    this.listeners.forEach((listener) => listener(state))
  }
}
