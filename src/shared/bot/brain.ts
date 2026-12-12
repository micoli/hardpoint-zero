import { BUTTONS, clampPitch, type Cmd } from '../core/cmd'
import { eyeOf, STEP_SECONDS } from '../core/movement'
import type { PlayerSim } from '../core/player'
import type { BotDifficulty } from '../core/settings'
import { distance, type Vec3 } from '../core/vec'
import { SLOT, usableSlot, weaponOf } from '../core/weapons'
import { FRAG_RADIUS, landingOf, launch, smokeBlocks, type Smoke } from '../core/grenades'
import { solidsOf, type GameMap } from '../map/map'
import { raycast } from '../physics/box'
import { findPath, navGridOf, nearestNode, type NavGrid, type NavNode } from './navGrid'

export type BotOrders = Omit<Cmd, 'seq' | 'view'>

export interface Contact {
  id: string
  pos: Vec3
  crouched: boolean
}

// Somewhere to be, besides fighting: stay within the radius, and hold the use key there if asked.
export interface Mission {
  goal: Vec3
  radius: number
  hold: boolean
}

export interface BotSenses {
  map: GameMap
  sim: PlayerSim
  yaw: number
  pitch: number
  // Everyone else alive.
  others: Contact[]
  smokes: Pick<Smoke, 'pos'>[]
  // Flashed: sees nothing for now.
  blind: boolean
  mission: Mission | null
}

interface Skill {
  reaction: number
  // Typical aiming error, in radians, before the aim settles on a target.
  aimError: number
  turnSpeed: number
  fieldOfView: number
  // Share of the recoil kick the bot pulls down against.
  recoilControl: number
  // Shots before letting go of the trigger at range.
  burst: number
  headshots: number
  // Stands still to shoot accurately instead of strafing.
  stopsToShoot: boolean
}

export const SKILLS: Record<BotDifficulty, Skill> = {
  easy: { reaction: 0.75, aimError: 0.09, turnSpeed: 4, fieldOfView: 1.7, recoilControl: 0, burst: 8, headshots: 0, stopsToShoot: false },
  normal: { reaction: 0.42, aimError: 0.045, turnSpeed: 7, fieldOfView: 2.1, recoilControl: 0.5, burst: 5, headshots: 0.15, stopsToShoot: false },
  hard: { reaction: 0.22, aimError: 0.02, turnSpeed: 11, fieldOfView: 2.5, recoilControl: 0.9, burst: 4, headshots: 0.35, stopsToShoot: true },
}

const SIGHT_RANGE = 70
const HEARING_RANGE = 3
const LOOK_EVERY = 0.1
const MEMORY_SECONDS = 5
const ARRIVED = 0.4
const STUCK_CHECK = 1
const STUCK_DISTANCE = 0.4
const REPATH_DELAY = 0.5
const TAP_PAUSE = 0.3
// A bot keeps moving during the fuse: far enough to leave the blast behind it, even running towards it.
const FRAG_MIN_RANGE = 17
// Seconds before checking again whether a grenade can be thrown safely.
const RETHROW_DELAY = 0.5
const TARGET_RADIUS = 0.28

const cores = new WeakMap<NavGrid, NavNode[]>()

const coreOf = (grid: NavGrid) => {
  const known = cores.get(grid)
  if (known) return known
  const core = grid.nodes.filter((node) => node.core)
  cores.set(grid, core)
  return core
}

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))

const turnToward = (current: number, target: number, step: number) => {
  const delta = wrap(target - current)
  return Math.abs(delta) <= step ? target : current + Math.sign(delta) * step
}

// Yaw and pitch that look from one point at another.
export const aimAt = (from: Vec3, to: Vec3): [number, number] => {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const dz = to[2] - from[2]
  return [Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz))]
}

// Strafe and forward amounts that walk along a world direction while looking elsewhere.
const steer = (yaw: number, dx: number, dz: number): [number, number] => {
  const length = Math.hypot(dx, dz)
  if (length < 1e-6) return [0, 0]
  const [x, z] = [dx / length, dz / length]
  const sin = Math.sin(yaw)
  const cos = Math.cos(yaw)
  return [cos * x - sin * z, -(sin * x + cos * z)]
}

const chestOf = (contact: Contact): Vec3 => [contact.pos[0], contact.pos[1] + (contact.crouched ? 0.7 : 1.15), contact.pos[2]]
const headOf = (contact: Contact): Vec3 => [contact.pos[0], contact.pos[1] + (contact.crouched ? 1.05 : 1.63), contact.pos[2]]

// Drives one bot: what it sees, where it walks and where it shoots, as the commands a player would send.
export class Brain {
  private target: string | null = null
  private seenFor = 0
  private lastSeen: { pos: Vec3; age: number } | null = null
  private alert: Vec3 | null = null
  private sinceLook = LOOK_EVERY
  private visible: Contact[] = []
  private path: Vec3[] = []
  private waypoint = 0
  private goal: Vec3 | null = null
  private repathIn = 0
  private error: [number, number] = [0, 0]
  private errorGoal: [number, number] = [0, 0]
  private errorIn = 0
  private aimHead = false
  private strafe = 1
  private strafeIn = 0
  private pauseIn = 0
  private grenadeIn = 0
  // On a mission that only asks to stay around somewhere, a bot rests a while and then strolls about.
  private restFor = 0
  private restLimit = 4
  private wandering = false
  private fired = false
  private stuckClock = 0
  private stuckFrom: Vec3 | null = null
  private stuck = 0
  private yaw = 0
  private pitch = 0

  constructor(
    private readonly skill: Skill,
    private readonly random: () => number,
  ) {}

  // Back to a blank mind, as after a respawn.
  reset(): void {
    this.target = null
    this.seenFor = 0
    this.lastSeen = null
    this.alert = null
    this.path = []
    this.goal = null
    this.wandering = false
    this.restFor = 0
    this.stuck = 0
    this.stuckFrom = null
    this.grenadeIn = 2 + this.random() * 6
  }

  // The slot of a grenade worth throwing at something this far, or -1; smoke is only for cover.
  private grenadeFor(arms: PlayerSim['arms'], range: number): number {
    if (arms.loadout[SLOT.frag] && range > FRAG_MIN_RANGE && range < 26) return SLOT.frag
    if (arms.loadout[SLOT.flash] && range > 7 && range < 30) return SLOT.flash
    return -1
  }

  // A grenade thrown now that bounces back off low cover would catch its thrower.
  private fragLandsNearby({ map, sim }: BotSenses, eye: Vec3): boolean {
    const thrown = launch(0, 'frag', '', eye, this.yaw, this.pitch, sim.body.vel)
    return distance(landingOf(thrown, map), eye) < FRAG_RADIUS + 3
  }

  // Shot from somewhere: the bot turns to look there.
  hear(from: Vec3): void {
    if (this.target) return
    this.alert = from
  }

  think(senses: BotSenses, dt = STEP_SECONDS): BotOrders {
    const { sim } = senses
    this.yaw = senses.yaw
    this.pitch = senses.pitch
    const eye = eyeOf(sim.body)
    this.look(senses, eye, dt)
    const target = this.visible.find((contact) => contact.id === this.target) ?? null
    this.drift(dt)

    let buttons = 0
    let move: [number, number] = [0, 0]
    let slot = -1
    const arms = sim.arms
    const weapon = weaponOf(arms)
    const ammo = arms.ammo[arms.slot]!
    const reserve = arms.reserve[arms.slot]!

    this.grenadeIn = Math.max(0, this.grenadeIn - dt)
    if (!target && weapon.slot >= SLOT.frag) slot = usableSlot(arms)
    else if (ammo === 0 && reserve === 0 && weapon.magazine > 0) slot = usableSlot(arms)
    else if (ammo === 0 || (!target && ammo < weapon.magazine / 2 && reserve > 0 && !this.lastSeen)) buttons |= BUTTONS.reload

    if (target) {
      const aimPoint = this.aimHead ? headOf(target) : chestOf(target)
      const [wantYaw, wantPitch] = aimAt(eye, aimPoint)
      const range = distance(eye, aimPoint)
      const settle = Math.max(0.3, 1 - this.seenFor / 1.5)
      const kick = weapon.recoil[Math.min(arms.burst, weapon.recoil.length - 1)]!
      const yaw = wantYaw + this.error[1] * settle - kick[1] * this.skill.recoilControl
      const pitch = wantPitch + this.error[0] * settle - kick[0] * this.skill.recoilControl
      const step = this.skill.turnSpeed * dt
      this.yaw = turnToward(this.yaw, yaw, step)
      this.pitch = clampPitch(turnToward(this.pitch, pitch, step))
      const off = Math.hypot(wrap(this.yaw - wantYaw), this.pitch - wantPitch)
      const tolerance = Math.atan2(TARGET_RADIUS, range) * (this.skill.stopsToShoot ? 1.2 : 2.5)
      const ready = this.seenFor >= this.skill.reaction && off < tolerance + this.skill.aimError * settle
      const grenade = this.grenadeFor(arms, range)
      if (weapon.slot < SLOT.frag && grenade >= 0 && this.seenFor > 0.4 && this.grenadeIn === 0) {
        if (grenade === SLOT.frag && this.fragLandsNearby(senses, eye)) this.grenadeIn = RETHROW_DELAY
        else {
          slot = grenade
          this.grenadeIn = 6 + this.random() * 8
        }
      }
      this.pauseIn = Math.max(0, this.pauseIn - dt)
      if (ready && range > 10 && arms.burst >= this.skill.burst) this.pauseIn = TAP_PAUSE
      const unsafeThrow = weapon.slot === SLOT.frag && this.fragLandsNearby(senses, eye)
      if (unsafeThrow) slot = usableSlot(arms)
      const shooting = ready && !unsafeThrow && this.pauseIn === 0 && ammo > 0 && arms.reload === 0
      // A semi-automatic weapon needs the trigger let go between shots.
      if (shooting && (weapon.automatic || !this.fired)) buttons |= BUTTONS.fire
      this.fired = (buttons & BUTTONS.fire) !== 0
      move = this.fight(range, shooting, dt)
      this.path = []
    } else {
      this.fired = false
      move = this.roam(senses, eye, dt)
      if (senses.mission?.hold && this.within(senses.mission, sim.body.pos)) buttons |= BUTTONS.use
    }

    if (this.unstick(sim.body.pos, move, dt)) buttons |= BUTTONS.jump
    return { move, yaw: this.yaw, pitch: this.pitch, buttons, slot }
  }

  private look(senses: BotSenses, eye: Vec3, dt: number): void {
    if (this.lastSeen) {
      this.lastSeen.age += dt
      if (this.lastSeen.age > MEMORY_SECONDS) this.lastSeen = null
    }
    this.sinceLook += dt
    if (this.sinceLook >= LOOK_EVERY) {
      this.sinceLook = 0
      const solids = solidsOf(senses.map)
      const half = this.skill.fieldOfView / 2
      this.visible = senses.blind ? [] : senses.others.filter((contact) => {
        const chest = chestOf(contact)
        const range = distance(eye, chest)
        if (range > SIGHT_RANGE) return false
        const [yaw, pitch] = aimAt(eye, chest)
        const facing = Math.abs(wrap(yaw - this.yaw)) <= half && Math.abs(pitch - this.pitch) <= half
        if (!facing && range > HEARING_RANGE && contact.id !== this.target) return false
        const dir: Vec3 = [(chest[0] - eye[0]) / range, (chest[1] - eye[1]) / range, (chest[2] - eye[2]) / range]
        return !raycast(eye, dir, solids, range) && !smokeBlocks(eye, chest, senses.smokes)
      })
      if (!this.visible.some((contact) => contact.id === this.target)) {
        const nearest = [...this.visible].sort((a, b) => distance(eye, a.pos) - distance(eye, b.pos))[0]
        this.target = nearest?.id ?? null
        this.seenFor = 0
        this.aimHead = this.random() < this.skill.headshots
      }
    }
    const target = this.visible.find((contact) => contact.id === this.target)
    if (!target) return
    this.seenFor += dt
    this.lastSeen = { pos: [...target.pos], age: 0 }
    this.alert = null
  }

  // The aim wanders around the target and settles as the bot keeps tracking it.
  private drift(dt: number): void {
    this.errorIn -= dt
    if (this.errorIn <= 0) {
      this.errorIn = 0.3 + this.random() * 0.4
      const angle = this.random() * Math.PI * 2
      const size = this.skill.aimError * (0.5 + this.random())
      this.errorGoal = [Math.sin(angle) * size, Math.cos(angle) * size]
    }
    const blend = Math.min(1, dt * 6)
    this.error = [this.error[0] + (this.errorGoal[0] - this.error[0]) * blend, this.error[1] + (this.errorGoal[1] - this.error[1]) * blend]
  }

  private fight(range: number, shooting: boolean, dt: number): [number, number] {
    this.strafeIn -= dt
    if (this.strafeIn <= 0) {
      this.strafeIn = 0.4 + this.random() * 0.8
      this.strafe = this.random() < 0.5 ? -1 : 1
    }
    if (shooting && this.skill.stopsToShoot) return [0, 0]
    const forward = range > 18 ? 1 : range < 5 ? -0.7 : 0
    return [this.strafe, forward]
  }

  private within({ goal, radius }: Mission, pos: Vec3): boolean {
    return Math.hypot(goal[0] - pos[0], goal[2] - pos[2]) <= radius
  }

  private roam(senses: BotSenses, eye: Vec3, dt: number): [number, number] {
    const grid = navGridOf(senses.map)
    const pos = senses.sim.body.pos
    const mission = senses.mission
    this.repathIn = Math.max(0, this.repathIn - dt)
    const chase = this.lastSeen?.pos ?? null
    if (mission && !chase && this.within(mission, pos) && this.path.length === 0) {
      this.wandering = false
      if (mission.hold) return [0, 0]
      this.restFor += dt
      if (this.restFor < this.restLimit) return [0, 0]
      this.restFor = 0
      this.restLimit = 3 + this.random() * 5
      const around = coreOf(grid).filter((node) => Math.hypot(node.pos[0] - mission.goal[0], node.pos[2] - mission.goal[2]) <= mission.radius)
      const spot = around[Math.floor(this.random() * around.length)]
      if (!spot) return [0, 0]
      this.route(grid, pos, spot.pos)
      this.wandering = true
    }
    if (chase && (!this.goal || distance(this.goal, chase) > 2) && this.repathIn === 0) {
      this.wandering = false
      this.route(grid, pos, chase)
    } else if (mission && !chase && !this.wandering && (!this.goal || distance(this.goal, mission.goal) > 1.5) && this.repathIn === 0) this.route(grid, pos, mission.goal)
    if (!this.path.length && this.repathIn === 0) {
      const destinations = coreOf(grid)
      this.route(grid, pos, mission?.goal ?? destinations[Math.floor(this.random() * destinations.length)]!.pos)
    }

    while (this.waypoint < this.path.length && Math.hypot(this.path[this.waypoint]![0] - pos[0], this.path[this.waypoint]![2] - pos[2]) < ARRIVED) this.waypoint++
    if (this.waypoint >= this.path.length) {
      this.path = []
      if (chase && distance(pos, chase) < 2) this.lastSeen = null
      return [0, 0]
    }

    const next = this.path[this.waypoint]!
    const ahead = this.path[Math.min(this.path.length - 1, this.waypoint + 4)]!
    const [lookYaw] = this.alert ? aimAt(eye, this.alert) : aimAt(pos, ahead)
    const step = this.skill.turnSpeed * 0.6 * dt
    this.yaw = turnToward(this.yaw, lookYaw, step)
    this.pitch = turnToward(this.pitch, 0, step)
    if (this.alert && Math.abs(wrap(this.yaw - lookYaw)) < 0.05) this.alert = null
    return steer(this.yaw, next[0] - pos[0], next[2] - pos[2])
  }

  private route(grid: NavGrid, from: Vec3, to: Vec3): void {
    this.repathIn = REPATH_DELAY
    const start = nearestNode(grid, from, true)
    const end = nearestNode(grid, to, true)
    this.goal = to
    this.waypoint = 0
    this.path = start && end ? (findPath(grid, start.id, end.id) ?? []) : []
  }

  // A bot that pushes without getting anywhere jumps, then gives up on where it was going.
  // Answers whether to jump.
  private unstick(pos: Vec3, move: [number, number], dt: number): boolean {
    const pushing = Math.hypot(move[0], move[1]) > 0.3
    this.stuckClock += dt
    if (this.stuckClock < STUCK_CHECK) return false
    this.stuckClock = 0
    const from = this.stuckFrom
    this.stuckFrom = [...pos]
    if (!from || !pushing || Math.hypot(pos[0] - from[0], pos[2] - from[2]) > STUCK_DISTANCE) {
      this.stuck = 0
      return false
    }
    this.stuck++
    if (this.stuck < 2) return true
    this.path = []
    this.lastSeen = null
    this.strafe = -this.strafe
    this.repathIn = 0
    return false
  }
}
