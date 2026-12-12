import { LocalHub as PeerLocalHub } from '@micoli/p2p-game'
import type { GameProtocol } from './protocol'

export class LocalHub extends PeerLocalHub<GameProtocol> {}
