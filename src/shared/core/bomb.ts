import type { Vec3 } from './vec'

export type BombState = 'none' | 'carried' | 'dropped' | 'planted' | 'defused' | 'exploded'

export interface Bomb {
  state: BombState
  carrier: string | null
  pos: Vec3
  site: string | null
  // Seconds before the explosion, once planted.
  fuse: number
}

export const PLANT_SECONDS = 3
export const FUSE_SECONDS = 40
export const DEFUSE_SECONDS = 10
export const DEFUSE_KIT_SECONDS = 5
export const PICKUP_RANGE = 1.6
export const USE_RANGE = 2
// A player holding the use key must be nearly still.
export const USE_MAX_SPEED = 1.5
export const BLAST_RADIUS = 16
export const BLAST_DAMAGE = 260

export const noBomb = (): Bomb => ({ state: 'none', carrier: null, pos: [0, 0, 0], site: null, fuse: 0 })

export const isLive = ({ state }: Bomb) => state === 'carried' || state === 'dropped' || state === 'planted'
