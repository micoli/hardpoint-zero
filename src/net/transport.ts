import type { Cmd } from '../shared/core/cmd'
import type { Action, Snapshot } from '../shared/core/types'
import type { WorldSave } from '../shared/core/world'

// Who a player is when they ask for a place; the token proves a place already theirs.
export interface Arrival {
  name: string
  token: string
}

export interface Seat {
  id: string
  name: string
}

// Everything the successor needs to take over as host.
export interface Replica {
  epoch: number
  world: WorldSave
  seats: [string, Seat][]
  joined: number
}

export type Message =
  | { type: 'host'; epoch: number }
  | ({ type: 'join' } & Arrival)
  | { type: 'full' }
  | { type: 'replaced' }
  | { type: 'cmds'; cmds: Cmd[] }
  | { type: 'action'; action: Action }
  | { type: 'snapshot'; snapshot: Snapshot; successor: string | null }
  | { type: 'replica'; packed: string }

export interface TransportHandlers {
  message: (message: Message, from: string) => void
  peerJoin: (peerId: string) => void
  peerLeave: (peerId: string) => void
}

export interface Transport {
  selfId: () => Promise<string>
  listen: (handlers: TransportHandlers) => void
  // Settles once the message is delivered, when the transport can tell.
  send: (message: Message, target?: string) => void | Promise<void>
  leave: () => void | Promise<void>
  // Round trip time to a peer, in milliseconds.
  ping?: (peerId: string) => Promise<number>
}
