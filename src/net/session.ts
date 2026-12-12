import type { PlayerLink, Session as LibSession, SessionState as LibSessionState } from '@micoli/p2p-game'
import type { Settings } from '../shared/core/settings'
import type { GameProtocol } from './protocol'

export type { PlayerLink }

export type SessionState = LibSessionState<GameProtocol['snapshot']>

export interface HostControls {
  start: () => void
  backToLobby: () => void
  resume: () => void
  configure: (changes: Partial<Settings>) => void
}

export interface Session extends LibSession<GameProtocol> {
  controls?: HostControls
  // How far behind the latest snapshot the other players are drawn, in seconds.
  readonly interpolationDelay: number
}
