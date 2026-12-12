import { mapOf, solidsOf, type GameMap } from '../map/map'
import { sanitizeCmd, type Cmd } from './cmd'
import {
  EVENTS_KEPT,
  HISTORY_SECONDS,
  MAX_HEALTH,
  MAX_PLAYERS,
  MAX_REWIND_SECONDS,
  NAME_LENGTH,
  PLAYER_COLORS,
  RESPAWN_SECONDS,
  SPAWN_PROTECTION_SECONDS,
} from './config'
import { trace, type Target, type Zone } from './hitboxes'
import { eyeOf, KILL_DEPTH, spawnBody, STEP_SECONDS } from './movement'
import { simulate, type PlayerSim } from './player'
import { hashString } from './random'
import { DEFAULT_SETTINGS, sanitizeSettings, type Settings } from './settings'
import type { GameEvent, Phase, PlayerView, RosterEntry, Snapshot } from './types'
import { direction, distance, lerpVec, roundVec, type Vec3 } from './vec'
import { freshArms, HEAD_MULTIPLIER, LEG_MULTIPLIER, WEAPONS, weaponOf, type Shot, type WeaponId } from './weapons'

// Commands a player may have in hand at once; more would let a modified client move faster than everyone.
const MAX_BUDGET = 12

export interface Player {
  id: string
  name: string
  color: string
  joined: number
  connected: boolean
  kills: number
  deaths: number
  sim: PlayerSim
  alive: boolean
  health: number
  respawnIn: number
  protectedFor: number
  ack: number
  yaw: number
  pitch: number
  budget: number
}

interface Frame {
  time: number
  targets: Target[]
}

export interface WorldSave {
  time: number
  phase: Phase
  settings: Settings
  clock: number
  winner: string | null
  revision: number
  eventSeq: number
  joins: number
  players: Player[]
}

type NewEvent = GameEvent extends infer E ? (E extends GameEvent ? Omit<E, 'id'> : never) : never

export const cleanName = (name: unknown) => (typeof name === 'string' ? name.replace(/\s+/g, ' ').trim().slice(0, NAME_LENGTH) : '')

export const seedOf = (id: string) => hashString(id)

const multiplier = (zone: Zone) => (zone === 'head' ? HEAD_MULTIPLIER : zone === 'legs' ? LEG_MULTIPLIER : 1)

export class World {
  time = 0
  phase: Phase = 'lobby'
  settings: Settings = DEFAULT_SETTINGS
  clock = 0
  winner: string | null = null
  host = 'host'
  // Bumped by everything that changes the outcome, so the successor is kept up to date.
  revision = 0
  private readonly players = new Map<string, Player>()
  private events: GameEvent[] = []
  private eventSeq = 0
  private history: Frame[] = []
  private joins = 0

  get map(): GameMap {
    return mapOf(this.settings.map)
  }

  get lastEvent(): number {
    return this.eventSeq
  }

  has(id: string): boolean {
    return this.players.has(id)
  }

  player(id: string): Player | undefined {
    return this.players.get(id)
  }

  roster(): Player[] {
    return [...this.players.values()].sort((a, b) => a.joined - b.joined)
  }

  add(id: string, name: string): boolean {
    if (this.players.has(id)) return true
    if (this.players.size >= MAX_PLAYERS) return false
    const taken = new Set([...this.players.values()].map((player) => player.color))
    const player: Player = {
      id,
      name: cleanName(name) || 'Player',
      color: PLAYER_COLORS.find((color) => !taken.has(color)) ?? PLAYER_COLORS[0]!,
      joined: ++this.joins,
      connected: true,
      kills: 0,
      deaths: 0,
      sim: { body: spawnBody([0, 0, 0]), arms: freshArms() },
      alive: false,
      health: 0,
      respawnIn: 0,
      protectedFor: 0,
      ack: 0,
      yaw: 0,
      pitch: 0,
      budget: MAX_BUDGET,
    }
    this.players.set(id, player)
    if (this.phase !== 'ended') this.respawn(player)
    this.revision++
    return true
  }

  rename(id: string, name: string): void {
    const player = this.players.get(id)
    const cleaned = cleanName(name)
    if (!player || !cleaned) return
    player.name = cleaned
    this.revision++
  }

  // In the lobby a player who leaves is gone; during a match their place and score wait for them.
  disconnect(id: string): void {
    const player = this.players.get(id)
    if (!player) return
    if (this.phase === 'lobby') this.players.delete(id)
    player.connected = false
    player.alive = false
    this.revision++
  }

  reconnect(id: string): void {
    const player = this.players.get(id)
    if (!player || player.connected) return
    player.connected = true
    player.respawnIn = 0
    if (this.phase !== 'ended') this.respawn(player)
    this.revision++
  }

  // After a host migration, everyone but the new host is away until they rejoin.
  holdPlacesBut(id: string): void {
    this.players.forEach((player) => {
      if (player.id === id) return
      player.connected = false
      player.alive = false
    })
  }

  configure(changes: Partial<Settings>): void {
    if (this.phase !== 'lobby') return
    const before = this.settings.map
    this.settings = sanitizeSettings(changes, this.settings)
    if (this.settings.map !== before) this.players.forEach((player) => player.connected && this.respawn(player))
    this.revision++
  }

  start(): void {
    if (this.phase !== 'lobby') return
    this.phase = 'playing'
    this.clock = this.settings.minutes * 60
    this.winner = null
    this.players.forEach((player) => {
      player.kills = 0
      player.deaths = 0
      if (player.connected) this.respawn(player)
    })
    this.revision++
  }

  backToLobby(): void {
    if (this.phase === 'lobby') return
    this.phase = 'lobby'
    this.clock = 0
    this.winner = null
    ;[...this.players.values()].filter((player) => !player.connected).forEach((player) => this.players.delete(player.id))
    this.players.forEach((player) => this.respawn(player))
    this.revision++
  }

  applyCmd(id: string, raw: unknown): void {
    const player = this.players.get(id)
    const cmd = sanitizeCmd(raw)
    if (!player || !cmd || !player.connected || cmd.seq <= player.ack) return
    player.ack = cmd.seq
    player.yaw = cmd.yaw
    player.pitch = cmd.pitch
    if (player.budget < 1) return
    player.budget -= 1
    if (!player.alive || this.phase === 'ended') return
    const { sim, shots, fallDamage } = simulate(player.sim, cmd, this.map, seedOf(id))
    player.sim = sim
    if (shots.length) player.protectedFor = 0
    if (fallDamage) this.damage(player, fallDamage, null, null, null, sim.body.pos)
    if (player.alive && sim.body.pos[1] < KILL_DEPTH) this.kill(player, null, null, null)
    shots.forEach((shot) => this.resolve(player, shot, cmd))
  }

  step(dt: number): void {
    this.time += dt
    this.players.forEach((player) => {
      player.budget = Math.min(MAX_BUDGET, player.budget + dt / STEP_SECONDS)
      player.protectedFor = Math.max(0, player.protectedFor - dt)
      if (player.alive || !player.connected || this.phase === 'ended') return
      player.respawnIn -= dt
      if (player.respawnIn <= 0) this.respawn(player)
    })
    if (this.phase === 'playing') {
      this.clock = Math.max(0, this.clock - dt)
      if (this.clock === 0) this.end(this.leader())
    }
    this.record()
  }

  snapshotFor(id: string, afterEvent: number): Snapshot {
    const self = this.players.get(id)
    return {
      time: this.time,
      selfId: id,
      host: this.host,
      ack: self?.ack ?? 0,
      phase: this.phase,
      settings: this.settings,
      clock: Math.ceil(this.clock),
      winner: this.winner,
      roster: this.roster().map(({ id, name, color, connected, kills, deaths }): RosterEntry => ({ id, name, color, connected, kills, deaths })),
      players: this.roster()
        .filter((player) => player.alive)
        .map(
          (player): PlayerView => ({
            id: player.id,
            pos: roundVec(player.sim.body.pos),
            yaw: Math.round(player.yaw * 1000) / 1000,
            pitch: Math.round(player.pitch * 1000) / 1000,
            crouched: player.sim.body.crouched,
            alive: true,
            weapon: weaponOf(player.sim.arms).id,
            speed: Math.round(Math.hypot(player.sim.body.vel[0], player.sim.body.vel[2]) * 100) / 100,
          }),
        ),
      self: self
        ? { sim: self.sim, alive: self.alive, health: self.health, respawnIn: Math.max(0, self.respawnIn), protectedFor: self.protectedFor }
        : null,
      events: this.events.filter((event) => event.id > afterEvent),
    }
  }

  // The first human to have joined, other than the host, who is still here.
  successor(): string | null {
    return this.roster().find((player) => player.connected && player.id !== this.host)?.id ?? null
  }

  save(): WorldSave {
    return {
      time: this.time,
      phase: this.phase,
      settings: this.settings,
      clock: this.clock,
      winner: this.winner,
      revision: this.revision,
      eventSeq: this.eventSeq,
      joins: this.joins,
      players: structuredClone(this.roster()),
    }
  }

  static restore(save: WorldSave): World {
    const world = new World()
    world.time = save.time
    world.phase = save.phase
    world.settings = sanitizeSettings(save.settings, DEFAULT_SETTINGS)
    world.clock = save.clock
    world.winner = save.winner
    world.revision = save.revision
    world.eventSeq = save.eventSeq
    world.joins = save.joins
    save.players.forEach((player) => world.players.set(player.id, { ...player, ack: 0, budget: MAX_BUDGET }))
    return world
  }

  private emit(event: NewEvent): void {
    this.events.push({ ...event, id: ++this.eventSeq } as GameEvent)
    if (this.events.length > EVENTS_KEPT) this.events = this.events.slice(-EVENTS_KEPT)
  }

  private leader(): string | null {
    const ranked = [...this.players.values()].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)
    return ranked[0]?.id ?? null
  }

  private end(winner: string | null): void {
    this.phase = 'ended'
    this.winner = winner
    this.clock = 0
    this.revision++
  }

  // Far from everyone alive, so nobody spawns in someone's sights.
  private respawn(player: Player): void {
    const others = [...this.players.values()].filter((other) => other.alive && other.id !== player.id).map((other) => other.sim.body.pos)
    const spawns = this.map.spawns
    const spot = spawns
      .map((spawn) => ({ spawn, room: Math.min(Infinity, ...others.map((pos) => distance(pos, spawn.at))) + Math.random() }))
      .sort((a, b) => b.room - a.room)[0]?.spawn ?? { at: [0, 0, 0] as Vec3, yaw: 0 }
    player.sim = { body: spawnBody(spot.at), arms: freshArms() }
    player.alive = true
    player.health = MAX_HEALTH
    player.respawnIn = 0
    player.protectedFor = SPAWN_PROTECTION_SECONDS
    player.yaw = spot.yaw
    player.pitch = 0
    this.emit({ kind: 'spawn', player: player.id, yaw: spot.yaw })
  }

  private record(): void {
    const targets = [...this.players.values()]
      .filter((player) => player.alive)
      .map((player) => ({ id: player.id, pos: [...player.sim.body.pos] as Vec3, crouched: player.sim.body.crouched }))
    this.history.push({ time: this.time, targets })
    const oldest = this.time - HISTORY_SECONDS
    while (this.history.length > 0 && this.history[0]!.time < oldest) this.history.shift()
  }

  // Where everyone was at the moment the shooter saw them, within limits.
  private targetsAt(view: number): Target[] {
    const live = [...this.players.values()]
      .filter((player) => player.alive)
      .map((player) => ({ id: player.id, pos: player.sim.body.pos, crouched: player.sim.body.crouched }))
    const time = Math.max(this.time - MAX_REWIND_SECONDS, Math.min(this.time, view))
    const after = this.history.findIndex((frame) => frame.time >= time)
    if (after <= 0) return live
    const [a, b] = [this.history[after - 1]!, this.history[after]!]
    const t = (time - a.time) / (b.time - a.time || 1)
    return live.map((target) => {
      const from = a.targets.find(({ id }) => id === target.id)
      const to = b.targets.find(({ id }) => id === target.id)
      if (!from || !to) return target
      return { id: target.id, pos: lerpVec(from.pos, to.pos, t), crouched: t < 0.5 ? from.crouched : to.crouched }
    })
  }

  private resolve(shooter: Player, shot: Shot, cmd: Cmd): void {
    const weapon = WEAPONS[shot.weapon]
    const origin = eyeOf(shooter.sim.body)
    const result = trace(origin, direction(shot.yaw, shot.pitch), weapon.range, solidsOf(this.map), this.targetsAt(cmd.view), shooter.id)
    this.emit({ kind: 'shot', by: shooter.id, weapon: weapon.id, from: roundVec(origin), to: roundVec(result.end), normal: result.normal, victim: result.victim?.id ?? null })
    if (!result.victim) return
    const victim = this.players.get(result.victim.id)
    if (!victim) return
    this.damage(victim, Math.round(weapon.damage * multiplier(result.victim.zone)), shooter, weapon.id, result.victim.zone, origin)
  }

  private damage(victim: Player, amount: number, attacker: Player | null, weapon: WeaponId | null, zone: Zone | null, from: Vec3): void {
    if (!victim.alive) return
    if (attacker && victim.protectedFor > 0) return
    victim.health = Math.max(0, victim.health - amount)
    this.emit({ kind: 'hit', by: attacker?.id ?? victim.id, target: victim.id, damage: amount, zone: zone ?? 'body', from: roundVec(from) })
    if (victim.health === 0) this.kill(victim, attacker, weapon, zone)
  }

  private kill(victim: Player, killer: Player | null, weapon: WeaponId | null, zone: Zone | null): void {
    victim.alive = false
    victim.health = 0
    victim.respawnIn = RESPAWN_SECONDS
    const scored = this.phase === 'playing'
    if (scored) victim.deaths++
    if (scored && killer && killer !== victim) killer.kills++
    this.emit({ kind: 'kill', killer: killer?.id ?? null, victim: victim.id, weapon, zone })
    this.revision++
    if (scored && killer && killer.kills >= this.settings.killLimit) this.end(killer.id)
  }
}
