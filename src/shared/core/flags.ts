import type { Team } from './teams'
import type { Vec3 } from './vec'

export interface Flag {
  team: Team
  home: Vec3
  pos: Vec3
  carrier: string | null
  // Seconds since it was dropped, or -1 while it is carried or at home.
  dropped: number
}

export type FlagState = 'home' | 'carried' | 'dropped'

export const CAPTURE_LIMIT = 3
export const FLAG_TOUCH_RANGE = 1.6
export const FLAG_RETURN_SECONDS = 20
export const FLAG_RESPAWN_SECONDS = 5

export const freshFlag = (team: Team, home: Vec3): Flag => ({ team, home: [...home], pos: [...home], carrier: null, dropped: -1 })

export const stateOf = (flag: Flag): FlagState => (flag.carrier ? 'carried' : flag.dropped >= 0 ? 'dropped' : 'home')

export const sendHome = (flag: Flag): void => {
  flag.pos = [...flag.home]
  flag.carrier = null
  flag.dropped = -1
}
