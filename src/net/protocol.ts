import type { Protocol } from '@micoli/p2p-game'
import type { Cmd } from '../shared/core/cmd'
import type { Action, Snapshot } from '../shared/core/types'
import type { WorldSave } from '../shared/core/world'

export interface GameProtocol extends Protocol {
  snapshot: Snapshot
  input: Cmd[]
  action: Action
  save: WorldSave
}

export type { Arrival } from '@micoli/p2p-game'
