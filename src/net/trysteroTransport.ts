import { createTrysteroTransport as createTransport } from '@micoli/p2p-game'
import type { GameProtocol } from './protocol'
import type { Transport } from './transport'

const APP_ID = 'hardpoint-zero'

export const createTrysteroTransport = (code: string): Transport => createTransport<GameProtocol>(APP_ID, code)
