import { PeerSession, type HostStart, type Persist as PeerPersist } from '@micoli/p2p-game'
import { STEP_SECONDS } from '../shared/core/movement'
import type { GameProtocol } from './protocol'
import type { SavedGame } from './savedGame'
import type { HostControls, Session } from './session'
import type { Arrival, Transport } from './transport'
import { worldGames, type WorldGame } from './worldGame'

// Two snapshots' worth at the usual rate: the next one is nearly always there before it is needed.
const GUEST_INTERPOLATION_DELAY = 0.1

export type Persist = PeerPersist<GameProtocol>

// A player's session for the whole game, switching between host and guest as the host migrates.
export class GameSession extends PeerSession<GameProtocol, WorldGame> implements Session {
  private constructor(transport: Transport, arrival: Arrival, start: HostStart<GameProtocol> | null, persist?: Persist) {
    super(transport, arrival, start, { factory: worldGames, persist })
  }

  static host(transport: Transport, arrival: Arrival, persist?: Persist): GameSession {
    return new GameSession(transport, arrival, arrival, persist)
  }

  static resume(transport: Transport, arrival: Arrival, { replica, selfId }: SavedGame, persist?: Persist): GameSession {
    return new GameSession(transport, arrival, { replica, selfId }, persist)
  }

  static join(transport: Transport, arrival: Arrival): GameSession {
    return new GameSession(transport, arrival, null)
  }

  override get controls(): HostControls | undefined {
    return super.controls as HostControls | undefined
  }

  get interpolationDelay(): number {
    return this.hosting ? STEP_SECONDS * 2 : GUEST_INTERPOLATION_DELAY
  }
}
