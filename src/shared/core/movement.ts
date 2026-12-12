import { solidsOf, type GameMap } from '../map/map'
import { overlaps, type Box } from '../physics/box'
import { pressed, type Cmd } from './cmd'
import type { Vec3 } from './vec'

export const STEP_SECONDS = 1 / 60
export const PLAYER_RADIUS = 0.35
export const STAND_HEIGHT = 1.8
export const CROUCH_HEIGHT = 1.2
export const STAND_EYE = 1.62
export const CROUCH_EYE = 1.05
export const RUN_SPEED = 5.5
export const WALK_SPEED = 2.6
export const CROUCH_SPEED = 2.1
const GROUND_ACCEL = 55
const AIR_ACCEL = 12
const GRAVITY = 20
const JUMP_SPEED = 6.6
const MAX_FALL = 28
const STEP_HEIGHT = 0.42
const SKIN = 0.001
const SAFE_LANDING = 11
const FALL_DAMAGE_PER_MS = 9
export const KILL_DEPTH = -20

export interface Body {
  pos: Vec3
  vel: Vec3
  onGround: boolean
  crouched: boolean
  jumpHeld: boolean
}

export const spawnBody = (at: Vec3): Body => ({ pos: [...at], vel: [0, 0, 0], onGround: true, crouched: false, jumpHeld: false })

export const heightOf = (body: Pick<Body, 'crouched'>) => (body.crouched ? CROUCH_HEIGHT : STAND_HEIGHT)

export const eyeOf = (body: Pick<Body, 'pos' | 'crouched'>): Vec3 => [
  body.pos[0],
  body.pos[1] + (body.crouched ? CROUCH_EYE : STAND_EYE),
  body.pos[2],
]

export const bodyBox = (pos: Vec3, height: number): Box => ({
  min: [pos[0] - PLAYER_RADIUS, pos[1], pos[2] - PLAYER_RADIUS],
  max: [pos[0] + PLAYER_RADIUS, pos[1] + height, pos[2] + PLAYER_RADIUS],
})

const blocked = (pos: Vec3, height: number, solids: readonly Box[]) => {
  const box = bodyBox(pos, height)
  return solids.some((solid) => overlaps(box, solid))
}

// Moves along one axis and pushes back out of whatever it entered; on the ground, low ledges are climbed.
const sweep = (pos: Vec3, axis: 0 | 1 | 2, delta: number, height: number, solids: readonly Box[], canStep: boolean): boolean => {
  if (delta === 0) return false
  pos[axis] += delta
  let hit = false
  for (const solid of solids) {
    if (!overlaps(bodyBox(pos, height), solid)) continue
    if (canStep && axis !== 1) {
      const rise = solid.max[1] - pos[1]
      const raised: Vec3 = [pos[0], solid.max[1] + SKIN, pos[2]]
      if (rise > 0 && rise <= STEP_HEIGHT && !blocked(raised, height, solids)) {
        pos[1] = raised[1]
        continue
      }
    }
    hit = true
    if (axis === 1) pos[1] = delta > 0 ? solid.min[1] - height - SKIN : solid.max[1] + SKIN
    else pos[axis] = delta > 0 ? solid.min[axis] - PLAYER_RADIUS - SKIN : solid.max[axis] + PLAYER_RADIUS + SKIN
  }
  return hit
}

const approach = (current: number, target: number, step: number) =>
  current < target ? Math.min(target, current + step) : Math.max(target, current - step)

export interface MoveResult {
  body: Body
  // Damage taken by landing too hard.
  fallDamage: number
}

export const speedLimit = (body: Body, cmd: Cmd, mobility: number) =>
  (body.crouched ? CROUCH_SPEED : pressed(cmd, 'walk') ? WALK_SPEED : RUN_SPEED) * mobility

export const move = (previous: Body, cmd: Cmd, map: GameMap, mobility = 1, dt = STEP_SECONDS): MoveResult => {
  const solids = solidsOf(map)
  const body: Body = { pos: [...previous.pos], vel: [...previous.vel], onGround: previous.onGround, crouched: previous.crouched, jumpHeld: previous.jumpHeld }

  const wantsCrouch = pressed(cmd, 'crouch')
  if (wantsCrouch) body.crouched = true
  else if (body.crouched && !blocked(body.pos, STAND_HEIGHT, solids)) body.crouched = false
  const height = heightOf(body)

  const [strafe, forward] = cmd.move
  const length = Math.hypot(strafe, forward)
  const [sx, fz] = length > 1 ? [strafe / length, forward / length] : [strafe, forward]
  const sin = Math.sin(cmd.yaw)
  const cos = Math.cos(cmd.yaw)
  const wishX = -sin * fz + cos * sx
  const wishZ = -cos * fz - sin * sx
  const limit = speedLimit(body, cmd, mobility)

  if (body.onGround) {
    body.vel[0] = approach(body.vel[0], wishX * limit, GROUND_ACCEL * dt * Math.max(Math.abs(wishX), 0.6))
    body.vel[2] = approach(body.vel[2], wishZ * limit, GROUND_ACCEL * dt * Math.max(Math.abs(wishZ), 0.6))
    const jump = pressed(cmd, 'jump')
    if (jump && !body.jumpHeld) {
      body.vel[1] = JUMP_SPEED
      body.onGround = false
    }
  } else {
    // Air control cannot add speed beyond running pace, so jumping never makes anyone faster.
    const before = Math.hypot(body.vel[0], body.vel[2])
    body.vel[0] += wishX * AIR_ACCEL * dt
    body.vel[2] += wishZ * AIR_ACCEL * dt
    const after = Math.hypot(body.vel[0], body.vel[2])
    const cap = Math.max(before, RUN_SPEED * mobility)
    if (after > cap) {
      body.vel[0] *= cap / after
      body.vel[2] *= cap / after
    }
  }
  body.jumpHeld = pressed(cmd, 'jump')

  body.vel[1] = Math.max(-MAX_FALL, body.vel[1] - GRAVITY * dt)
  const falling = body.vel[1]
  const grounded = body.onGround
  if (sweep(body.pos, 0, body.vel[0] * dt, height, solids, grounded)) body.vel[0] = 0
  if (sweep(body.pos, 2, body.vel[2] * dt, height, solids, grounded)) body.vel[2] = 0
  const hitY = sweep(body.pos, 1, body.vel[1] * dt, height, solids, false)
  body.onGround = hitY && falling <= 0
  if (hitY) body.vel[1] = 0
  // Keeps contact on the way down a step rather than floating off it.
  if (!body.onGround && grounded && falling <= 0 && body.vel[1] <= 0) {
    const probe: Vec3 = [body.pos[0], body.pos[1] - STEP_HEIGHT, body.pos[2]]
    if (blocked(probe, height, solids)) {
      sweep(body.pos, 1, -STEP_HEIGHT, height, solids, false)
      body.onGround = true
      body.vel[1] = 0
    }
  }

  const landed = body.onGround && !grounded
  const fallDamage = landed && -falling > SAFE_LANDING ? Math.round((-falling - SAFE_LANDING) * FALL_DAMAGE_PER_MS) : 0
  return { body, fallDamage }
}
