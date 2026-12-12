import type { Cmd } from '../shared/core/cmd'
import type { Action } from '../shared/core/types'
import { GuestSession } from './guestSession'
import { HostSession, type HostStart } from './hostSession'
import type { HostControls, Session, SessionState } from './session'
import type { Arrival, Message, Transport, TransportHandlers } from './transport'

// A player's session for the whole game, switching between host and guest as the host migrates.
export class GameSession implements Session {
  private current: Session
  private handlers: TransportHandlers | null = null
  private readonly relay: Transport
  private readonly listeners = new Set<(state: SessionState) => void>()
  private unsubscribe: () => void = () => {}

  private constructor(
    private readonly transport: Transport,
    private readonly arrival: Arrival,
    hosting: boolean,
  ) {
    this.relay = {
      selfId: () => transport.selfId(),
      listen: (handlers) => (this.handlers = handlers),
      send: (message, target) => transport.send(message, target),
      leave: () => {},
      ping: transport.ping,
    }
    transport.listen({
      message: (message, from) => this.handlers?.message(message, from),
      peerJoin: (peerId) => this.handlers?.peerJoin(peerId),
      peerLeave: (peerId) => this.handlers?.peerLeave(peerId),
    })
    this.current = hosting ? this.host(arrival) : this.guest()
    this.follow()
  }

  static host(transport: Transport, arrival: Arrival): GameSession {
    return new GameSession(transport, arrival, true)
  }

  static join(transport: Transport, arrival: Arrival): GameSession {
    return new GameSession(transport, arrival, false)
  }

  get controls(): HostControls | undefined {
    return this.current.controls
  }

  get hosting(): boolean {
    return this.current instanceof HostSession
  }

  get interpolationDelay(): number {
    return this.current.interpolationDelay
  }

  subscribe(listener: (state: SessionState) => void) {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  sendCmds(cmds: Cmd[]): void {
    this.current.sendCmds(cmds)
  }

  act(action: Action): void {
    this.current.act(action)
  }

  latency(): Promise<number | null> {
    return this.current.latency?.() ?? Promise.resolve(null)
  }

  leave() {
    this.unsubscribe()
    this.current.leave()
    return this.transport.leave()
  }

  private host(start: HostStart): HostSession {
    return new HostSession(this.relay, start, { demoted: (message, from) => this.demote(message, from) })
  }

  private guest(): GuestSession {
    return new GuestSession(this.relay, this.arrival, {
      promoted: (replica, selfId) => this.switchTo(() => this.host({ replica, selfId })),
    })
  }

  private demote(message: Message, from: string): void {
    this.switchTo(() => this.guest())
    this.handlers?.message(message, from)
  }

  private switchTo(next: () => Session): void {
    this.unsubscribe()
    void this.current.leave()
    this.current = next()
    this.follow()
  }

  private follow(): void {
    this.unsubscribe = this.current.subscribe((state) => this.listeners.forEach((listener) => listener(state)))
  }
}
