import type { Cmd } from '../shared/core/cmd'
import type { Settings } from '../shared/core/settings'
import type { Action, Snapshot } from '../shared/core/types'

export interface SessionState {
  snapshot: Snapshot | null
  error: 'full' | 'hostAway' | 'hostLeft' | 'replaced' | null
}

export interface HostControls {
  start: () => void
  backToLobby: () => void
  configure: (changes: Partial<Settings>) => void
}

export interface Session {
  controls?: HostControls
  // How far behind the latest snapshot the other players are drawn, in seconds.
  readonly interpolationDelay: number
  subscribe: (listener: (state: SessionState) => void) => () => void
  sendCmds: (cmds: Cmd[]) => void
  act: (action: Action) => void
  leave: () => void | Promise<void>
  // Round trip time to the host, null when there is none to measure.
  latency?: () => Promise<number | null>
}
