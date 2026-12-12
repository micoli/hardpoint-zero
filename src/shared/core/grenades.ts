import { solidsOf, type GameMap } from '../map/map'
import { overlaps, type Box } from '../physics/box'
import type { GrenadeId } from './weapons'
import { direction, type Vec3 } from './vec'

export const GRENADE_RADIUS = 0.09
const GRAVITY = 16
const THROW_SPEED = 15
const BOUNCE = 0.45
const GROUND_FRICTION = 0.8
const REST_SPEED = 0.4
const MAX_AGE = 8

export const FUSE_SECONDS: Record<GrenadeId, number> = { frag: 1.6, flash: 1.4, smoke: 1.8 }
export const FRAG_RADIUS = 7
export const FRAG_DAMAGE = 100
export const FLASH_RANGE = 35
export const FLASH_MAX_SECONDS = 4.5
export const SMOKE_RADIUS = 3.2
export const SMOKE_SECONDS = 15

export interface Grenade {
  id: number
  weapon: GrenadeId
  pos: Vec3
  vel: Vec3
  fuse: number
  owner: string
}

export interface Smoke {
  id: number
  pos: Vec3
  age: number
}

// Thrown from the eye along the aim, lofted a little and carrying part of the thrower's own speed.
export const launch = (id: number, weapon: GrenadeId, owner: string, eye: Vec3, yaw: number, pitch: number, carried: Vec3): Grenade => {
  const [dx, dy, dz] = direction(yaw, pitch + 0.15)
  return {
    id,
    weapon,
    owner,
    pos: [eye[0] + dx * 0.4, eye[1] + dy * 0.4 - 0.1, eye[2] + dz * 0.4],
    vel: [dx * THROW_SPEED + carried[0] * 0.5, dy * THROW_SPEED + carried[1] * 0.3, dz * THROW_SPEED + carried[2] * 0.5],
    fuse: FUSE_SECONDS[weapon],
  }
}

const boxAt = (pos: Vec3): Box => ({
  min: [pos[0] - GRENADE_RADIUS, pos[1] - GRENADE_RADIUS, pos[2] - GRENADE_RADIUS],
  max: [pos[0] + GRENADE_RADIUS, pos[1] + GRENADE_RADIUS, pos[2] + GRENADE_RADIUS],
})

const SKIN = 0.001

// One step of flight: gravity, then a move along each axis that bounces off what it enters.
export const stepGrenade = (grenade: Grenade, map: GameMap, dt: number): Grenade => {
  const solids = solidsOf(map)
  const pos: Vec3 = [...grenade.pos]
  const vel: Vec3 = [...grenade.vel]
  vel[1] -= GRAVITY * dt
  let grounded = false
  for (const axis of [0, 2, 1] as const) {
    pos[axis] += vel[axis] * dt
    for (const solid of solids) {
      if (!overlaps(boxAt(pos), solid)) continue
      const forward = vel[axis] > 0
      pos[axis] = forward ? solid.min[axis] - GRENADE_RADIUS - SKIN : solid.max[axis] + GRENADE_RADIUS + SKIN
      vel[axis] = -vel[axis] * BOUNCE
      if (axis === 1 && !forward) grounded = true
    }
  }
  if (grounded) {
    vel[0] *= GROUND_FRICTION
    vel[2] *= GROUND_FRICTION
    if (Math.hypot(vel[0], vel[1], vel[2]) < REST_SPEED) vel.fill(0)
  }
  return { ...grenade, pos, vel, fuse: grenade.fuse - dt }
}

// Where a grenade ends up when its fuse runs out.
export const landingOf = (grenade: Grenade, map: GameMap, dt = 1 / 60): Vec3 => {
  let current = grenade
  while (current.fuse > 0 && !isLost(current)) current = stepGrenade(current, map, dt)
  return current.pos
}

export const isLost = (grenade: Grenade) => grenade.pos[1] < -20 || FUSE_SECONDS[grenade.weapon] - grenade.fuse > MAX_AGE

// Whether the segment from one point to another passes through a cloud of smoke.
export const smokeBlocks = (from: Vec3, to: Vec3, smokes: readonly Pick<Smoke, 'pos'>[]): boolean =>
  smokes.some(({ pos }) => {
    const d: Vec3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]]
    const f: Vec3 = [pos[0] - from[0], pos[1] + 1 - from[1], pos[2] - from[2]]
    const length2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2]
    const t = length2 === 0 ? 0 : Math.max(0, Math.min(1, (f[0] * d[0] + f[1] * d[1] + f[2] * d[2]) / length2))
    const nearest = Math.hypot(f[0] - d[0] * t, f[1] - d[1] * t, f[2] - d[2] * t)
    return nearest < SMOKE_RADIUS * 0.85
  })
