import type { Vec3 } from './vec'

export interface Hostage {
  id: number
  pos: Vec3
  yaw: number
  health: number
  alive: boolean
  rescued: boolean
  // The Vanguard player the hostage follows.
  leader: string | null
  // Where the leader has been, oldest first; the hostage walks the same way.
  trail: Vec3[]
  speed: number
}

export type HostageState = 'free' | 'led' | 'dead' | 'rescued'

export const HOSTAGE_HEALTH = 100
export const HOSTAGE_SPEED = 4.2
export const HOSTAGE_USE_SECONDS = 1
// Pace of the trail a leader leaves, and how close behind the leader a hostage stays.
export const TRAIL_SPACING = 0.5
export const TRAIL_LENGTH = 300
export const FOLLOW_GAP = 1.6
// Money lost for killing a hostage, when weapons are paid for.
export const HOSTAGE_PENALTY = 1000

export const stateOf = ({ alive, rescued, leader }: Hostage): HostageState => (rescued ? 'rescued' : !alive ? 'dead' : leader ? 'led' : 'free')

export const freshHostage = (id: number, pos: Vec3, yaw: number): Hostage => ({
  id,
  pos: [...pos],
  yaw,
  health: HOSTAGE_HEALTH,
  alive: true,
  rescued: false,
  leader: null,
  trail: [],
  speed: 0,
})

const horizontal = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[2] - b[2])

// A led hostage walks the trail of its leader, stopping close behind them.
export const follow = (hostage: Hostage, leader: Vec3, dt: number): void => {
  const last = hostage.trail.at(-1)
  if (!last || horizontal(last, leader) >= TRAIL_SPACING) hostage.trail.push([...leader])
  if (hostage.trail.length > TRAIL_LENGTH) hostage.trail.shift()
  hostage.speed = 0
  if (horizontal(hostage.pos, leader) <= FOLLOW_GAP) return
  let budget = HOSTAGE_SPEED * dt
  while (budget > 0 && hostage.trail.length > 0) {
    const next = hostage.trail[0]!
    const gap = horizontal(hostage.pos, next)
    if (gap <= budget) {
      hostage.pos = [next[0], next[1], next[2]]
      hostage.trail.shift()
      budget -= gap
      continue
    }
    const share = budget / gap
    hostage.yaw = Math.atan2(-(next[0] - hostage.pos[0]), -(next[2] - hostage.pos[2]))
    hostage.pos = [hostage.pos[0] + (next[0] - hostage.pos[0]) * share, hostage.pos[1] + (next[1] - hostage.pos[1]) * share, hostage.pos[2] + (next[2] - hostage.pos[2]) * share]
    budget = 0
  }
  hostage.speed = Math.min(HOSTAGE_SPEED, (HOSTAGE_SPEED * dt - budget) / dt)
}
