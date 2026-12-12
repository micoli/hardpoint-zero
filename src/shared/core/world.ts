import { Brain, SKILLS, type Mission } from '../bot/brain'
import { BOT_NAMES } from '../bot/names'
import { mapOf, solidsOf, type GameMap, type GameMode, type Site } from '../map/map'
import { raycast } from '../physics/box'
import { pressed, sanitizeCmd, type Cmd } from './cmd'
import { resolveSkin } from './skins'
import { CAPTURE_LIMIT, FLAG_RESPAWN_SECONDS, FLAG_RETURN_SECONDS, FLAG_TOUCH_RANGE, freshFlag, sendHome, stateOf as flagStateOf, type Flag } from './flags'
import { follow, freshHostage, HOSTAGE_PENALTY, HOSTAGE_USE_SECONDS, stateOf, type Hostage } from './hostages'
import { BLAST_DAMAGE, BLAST_RADIUS, DEFUSE_KIT_SECONDS, DEFUSE_SECONDS, FUSE_SECONDS, noBomb, PICKUP_RANGE, PLANT_SECONDS, USE_MAX_SPEED, USE_RANGE, type Bomb } from './bomb'
import {
  ARMOR_ABSORPTION,
  BUY_RADIUS,
  DEFUSER_PRICE,
  LOSS_BONUS,
  ROUND_PAUSE_SECONDS,
  ROUND_SECONDS,
  WIN_BONUS,
  BUY_SECONDS,
  EVENTS_KEPT,
  HELMET_PRICE,
  HISTORY_SECONDS,
  MAX_ARMOR,
  MAX_MONEY,
  VEST_PRICE,
  MAX_HEALTH,
  MAX_PLAYERS,
  MAX_REWIND_SECONDS,
  NAME_LENGTH,
  PLAYER_COLORS,
  RESPAWN_SECONDS,
  SPAWN_PROTECTION_SECONDS,
} from './config'
import { FLASH_MAX_SECONDS, FLASH_RANGE, FRAG_DAMAGE, FRAG_RADIUS, isLost, launch, SMOKE_SECONDS, stepGrenade, type Grenade, type Smoke } from './grenades'
import { trace, type Target, type Zone } from './hitboxes'
import { eyeOf, KILL_DEPTH, spawnBody, STEP_SECONDS } from './movement'
import { simulate, type PlayerSim } from './player'
import { createRandom, hashString } from './random'
import { DEFAULT_SETTINGS, sanitizeSettings, type Settings } from './settings'
import { otherTeam, TEAM_COLORS, type Team } from './teams'
import type { GameEvent, Item, ObjectiveView, Phase, PlayerView, RosterEntry, RoundReason, RoundView, Snapshot } from './types'
import { direction, distance, lerpVec, roundVec, type Vec3 } from './vec'
import {
  FREE_LOADOUT,
  freshArms,
  bestSlot,
  give,
  isGrenade,
  LEG_MULTIPLIER,
  POOR_LOADOUT,
  WEAPON_IDS,
  WEAPONS,
  weaponOf,
  type Loadout,
  type Shot,
  type Throw,
  type WeaponId,
} from './weapons'

// Commands a player may have in hand at once; more would let a modified client move faster than everyone.
const MAX_BUDGET = 12

export interface Player {
  id: string
  name: string
  color: string
  skin: string | null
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
  bot: boolean
  money: number
  armor: number
  helmet: boolean
  blind: number
  // What a player carries from one life to the next when weapons are free.
  kit: { loadout: Loadout; vest: boolean; helmet: boolean; defuser: boolean }
  spawn: Vec3
  buyLeft: number
  team: Team | null
  defuser: boolean
  // Whether the use key is held, and for how long it has been held to some effect.
  using: boolean
  useFor: number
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
  winnerTeam: Team | null
  scores: Record<Team, number>
  round: RoundView | null
  played: number
  bomb: Bomb
  hostages: Hostage[]
  flags: Flag[]
  plantSite: string | null
  revision: number
  eventSeq: number
  joins: number
  grenadeSeq: number
  grenades: Grenade[]
  smokes: Smoke[]
  players: Player[]
}

type NewEvent = GameEvent extends infer E ? (E extends GameEvent ? Omit<E, 'id'> : never) : never

export const cleanName = (name: unknown) => (typeof name === 'string' ? name.replace(/\s+/g, ' ').trim().slice(0, NAME_LENGTH) : '')

export const seedOf = (id: string) => hashString(id)

const still = (player: Player) => Math.hypot(player.sim.body.vel[0], player.sim.body.vel[2]) <= USE_MAX_SPEED

const multiplier = (zone: Zone, weapon: WeaponId) => (zone === 'head' ? WEAPONS[weapon].headMultiplier : zone === 'legs' ? LEG_MULTIPLIER : 1)

export class World {
  time = 0
  phase: Phase = 'lobby'
  settings: Settings = DEFAULT_SETTINGS
  clock = 0
  winner: string | null = null
  winnerTeam: Team | null = null
  scores: Record<Team, number> = { vanguard: 0, syndicate: 0 }
  round: RoundView | null = null
  // Rounds finished, to know when the sides swap.
  private played = 0
  private bomb: Bomb = noBomb()
  private hostages: Hostage[] = []
  private flags: Flag[] = []
  private plantSite: string | null = null
  host = 'host'
  // Bumped by everything that changes the outcome, so the successor is kept up to date.
  revision = 0
  // Bumped each time the host resumes from the pause menu, so guests can close theirs.
  resumes = 0
  private readonly players = new Map<string, Player>()
  private events: GameEvent[] = []
  private eventSeq = 0
  private history: Frame[] = []
  private joins = 0
  private grenadeSeq = 0
  private grenades: Grenade[] = []
  private smokes: Smoke[] = []
  private readonly brains = new Map<string, Brain>()
  private readonly random: () => number

  constructor(seed = Math.floor(Math.random() * 2 ** 32)) {
    this.random = createRandom(seed)
  }

  get map(): GameMap {
    return mapOf(this.settings.map)
  }

  get mode(): GameMode {
    return this.settings.mode
  }

  get teamed(): boolean {
    return this.settings.mode !== 'deathmatch'
  }

  get roundBased(): boolean {
    return this.settings.mode === 'bomb' || this.settings.mode === 'hostage'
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
    const added = this.join(id, name, false)
    if (added) this.syncBots()
    return added
  }

  private join(id: string, name: string, bot: boolean): boolean {
    // A bot gives its place up to a player.
    if (this.players.size >= MAX_PLAYERS && !bot) this.dropBot()
    if (this.players.size >= MAX_PLAYERS) return false
    const taken = new Set([...this.players.values()].map((player) => player.color))
    const player: Player = {
      id,
      name: cleanName(name) || 'Player',
      color: PLAYER_COLORS.find((color) => !taken.has(color)) ?? PLAYER_COLORS[0]!,
      skin: null,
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
      bot,
      money: this.settings.startMoney,
      armor: 0,
      helmet: false,
      blind: 0,
      kit: { loadout: [...FREE_LOADOUT], vest: false, helmet: false, defuser: false },
      spawn: [0, 0, 0],
      buyLeft: 0,
      team: this.teamFor(),
      defuser: false,
      using: false,
      useFor: 0,
    }
    this.players.set(id, player)
    if (this.phase !== 'ended' && !this.betweenRounds) this.respawn(player)
    this.revision++
    return true
  }

  // A round in progress is not joined: whoever arrives waits for the next one.
  private get betweenRounds(): boolean {
    return this.roundBased && this.phase === 'playing'
  }

  private teamFor(): Team | null {
    if (!this.teamed) return null
    const size = (team: Team) => [...this.players.values()].filter((player) => player.team === team).length
    return size('vanguard') <= size('syndicate') ? 'vanguard' : 'syndicate'
  }

  private assignTeams(): void {
    const counts: Record<Team, number> = { vanguard: 0, syndicate: 0 }
    this.roster().forEach((player) => {
      if (!this.teamed) return void (player.team = null)
      const team: Team = counts.vanguard <= counts.syndicate ? 'vanguard' : 'syndicate'
      player.team = team
      counts[team]++
    })
  }

  setSkin(id: string, skin: string): void {
    const player = this.players.get(id)
    if (!player || typeof skin !== 'string') return
    player.skin = skin
    this.revision++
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
    this.dropBomb(player)
    this.dropFlag(player)
    player.connected = false
    player.alive = false
    this.syncBots()
    this.revision++
  }

  reconnect(id: string): void {
    const player = this.players.get(id)
    if (!player || player.connected) return
    player.connected = true
    player.respawnIn = 0
    if (this.phase !== 'ended' && !this.betweenRounds) this.respawn(player)
    this.revision++
  }

  // After a host migration, everyone but the new host is away until they rejoin.
  holdPlacesBut(id: string): void {
    this.players.forEach((player) => {
      if (player.id === id || player.bot) return
      this.dropBomb(player)
      this.dropFlag(player)
      player.connected = false
      player.alive = false
    })
  }

  configure(changes: Partial<Settings>): void {
    if (this.phase !== 'lobby') return
    const before = `${this.settings.map}/${this.settings.mode}`
    this.settings = sanitizeSettings(changes, this.settings)
    if (!this.map.modes.includes(this.settings.mode)) this.settings = { ...this.settings, mode: this.map.modes[0] ?? 'deathmatch' }
    this.assignTeams()
    if (`${this.settings.map}/${this.settings.mode}` !== before) this.players.forEach((player) => player.connected && this.respawn(player))
    this.brains.clear()
    this.players.forEach((player) => (player.money = this.settings.startMoney))
    this.syncBots()
    this.revision++
  }

  start(): void {
    if (this.phase !== 'lobby') return
    this.phase = 'playing'
    this.clock = this.settings.minutes * 60
    this.winner = null
    this.winnerTeam = null
    this.scores = { vanguard: 0, syndicate: 0 }
    this.played = 0
    this.round = null
    this.bomb = noBomb()
    this.hostages = []
    this.flags = this.mode === 'flag' ? this.placeFlags() : []
    this.grenades = []
    this.smokes = []
    this.assignTeams()
    this.players.forEach((player) => {
      player.kills = 0
      player.deaths = 0
      player.money = this.settings.startMoney
      player.kit = { loadout: [...FREE_LOADOUT], vest: false, helmet: false, defuser: false }
      if (player.connected && !this.roundBased) this.respawn(player)
    })
    if (this.roundBased) this.startRound()
    this.revision++
  }

  resume(): void {
    this.resumes++
    this.revision++
  }

  backToLobby(): void {
    if (this.phase === 'lobby') return
    this.phase = 'lobby'
    this.clock = 0
    this.winner = null
    this.winnerTeam = null
    this.round = null
    this.bomb = noBomb()
    this.hostages = []
    this.flags = []
    ;[...this.players.values()].filter((player) => !player.connected).forEach((player) => this.players.delete(player.id))
    this.grenades = []
    this.smokes = []
    this.syncBots()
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
    this.act(player, cmd)
  }

  private act(player: Player, cmd: Cmd): void {
    if (!player.alive || this.phase === 'ended') return
    const id = player.id
    player.using = pressed(cmd, 'use')
    const { sim, shots, throws, fallDamage } = simulate(player.sim, cmd, this.map, seedOf(id))
    player.sim = sim
    throws.forEach((thrown) => this.launchGrenade(player, thrown))
    if (shots.length) player.protectedFor = 0
    if (fallDamage) this.damage(player, fallDamage, null, null, null, sim.body.pos)
    if (player.alive && sim.body.pos[1] < KILL_DEPTH) this.kill(player, null, null, null)
    shots.forEach((shot) => this.resolve(player, shot, cmd))
  }

  step(dt: number): void {
    this.time += dt
    this.drive(dt)
    this.players.forEach((player) => {
      player.budget = Math.min(MAX_BUDGET, player.budget + dt / STEP_SECONDS)
      player.protectedFor = Math.max(0, player.protectedFor - dt)
      player.blind = Math.max(0, player.blind - dt)
      player.buyLeft = Math.max(0, player.buyLeft - dt)
      if (player.alive || !player.connected || this.phase === 'ended' || this.betweenRounds) return
      player.respawnIn -= dt
      if (player.respawnIn <= 0) this.respawn(player)
    })
    this.flyGrenades(dt)
    if (this.phase === 'playing' && this.round) this.stepRound(dt)
    else if (this.phase === 'playing') {
      this.clock = Math.max(0, this.clock - dt)
      if (this.mode === 'flag') this.stepFlags(dt)
      if (this.clock === 0 && this.phase === 'playing') this.timeUp()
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
      resumes: this.resumes,
      settings: this.settings,
      clock: Math.ceil(this.clock),
      winner: this.winner,
      winnerTeam: this.winnerTeam,
      scores: this.scores,
      round: this.round,
      objective: this.objectiveView(),
      roster: this.roster().map(
        (player): RosterEntry => {
          const skin = resolveSkin(player.skin, player.team)
          const { id, name, connected, kills, deaths, bot, team } = player
          return { id, name, color: skin?.color ?? player.color, skin: skin?.id ?? null, connected, kills, deaths, bot, team }
        },
      ),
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
        )
        .concat(this.hostageViews()),
      self: self
        ? {
            sim: self.sim,
            alive: self.alive,
            health: self.health,
            respawnIn: Math.max(0, self.respawnIn),
            protectedFor: self.protectedFor,
            money: self.money,
            armor: self.armor,
            helmet: self.helmet,
            blind: self.blind,
            canBuy: self.alive && this.canBuy(self),
            team: self.team,
            defuser: self.defuser,
            carrying: (this.bomb.state === 'carried' && this.bomb.carrier === self.id) || this.flags.some((flag) => flag.carrier === self.id),
            progress: this.progressOf(self),
          }
        : null,
      grenades: this.grenades.map(({ id, weapon, pos }) => ({ id, weapon, pos: roundVec(pos) })),
      smokes: this.smokes.map(({ id, pos, age }) => ({ id, pos, age: Math.round(age * 10) / 10 })),
      events: this.events.filter((event) => event.id > afterEvent),
    }
  }

  // The first human to have joined, other than the host, who is still here.
  successor(): string | null {
    return this.roster().find((player) => player.connected && !player.bot && player.id !== this.host)?.id ?? null
  }

  save(): WorldSave {
    return {
      time: this.time,
      phase: this.phase,
      settings: this.settings,
      clock: this.clock,
      winner: this.winner,
      winnerTeam: this.winnerTeam,
      scores: { ...this.scores },
      round: this.round && { ...this.round },
      played: this.played,
      bomb: structuredClone(this.bomb),
      hostages: structuredClone(this.hostages),
      flags: structuredClone(this.flags),
      plantSite: this.plantSite,
      revision: this.revision,
      eventSeq: this.eventSeq,
      joins: this.joins,
      grenadeSeq: this.grenadeSeq,
      grenades: structuredClone(this.grenades),
      smokes: structuredClone(this.smokes),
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
    world.winnerTeam = save.winnerTeam ?? null
    world.scores = save.scores ?? { vanguard: 0, syndicate: 0 }
    world.round = save.round ?? null
    world.played = save.played ?? 0
    world.bomb = save.bomb ?? noBomb()
    world.hostages = save.hostages ?? []
    world.flags = save.flags ?? []
    world.plantSite = save.plantSite ?? null
    world.revision = save.revision
    world.eventSeq = save.eventSeq
    world.joins = save.joins
    world.grenadeSeq = save.grenadeSeq ?? 0
    world.grenades = save.grenades ?? []
    world.smokes = save.smokes ?? []
    save.players.forEach((player) =>
      world.players.set(player.id, { ...player, bot: player.bot === true, ack: 0, budget: MAX_BUDGET, team: player.team ?? null, skin: player.skin ?? null, defuser: player.defuser === true, using: false, useFor: 0, kit: { ...player.kit, defuser: player.kit.defuser === true } }),
    )
    return world
  }

  // As many bots as the settings ask for, within the room the players leave.
  private syncBots(): void {
    const all = [...this.players.values()]
    const people = all.filter((player) => !player.bot).length
    const wanted = Math.max(0, Math.min(this.settings.bots, MAX_PLAYERS - people))
    const bots = all.filter((player) => player.bot)
    for (let i = bots.length; i > wanted; i--) this.dropBot()
    for (let i = bots.length; i < wanted; i++) {
      const used = new Set(this.players.keys())
      const index = BOT_NAMES.findIndex((_, n) => !used.has(`bot-${n}`))
      if (index < 0) return
      this.join(`bot-${index}`, BOT_NAMES[index]!, true)
    }
  }

  private dropBot(): void {
    const last = this.roster().filter((player) => player.bot).at(-1)
    if (!last) return
    this.players.delete(last.id)
    this.brains.delete(last.id)
    this.revision++
  }

  private brainOf(player: Player): Brain {
    const known = this.brains.get(player.id)
    if (known) return known
    const brain = new Brain(SKILLS[this.settings.botDifficulty], createRandom(Math.floor(this.random() * 2 ** 32)))
    this.brains.set(player.id, brain)
    return brain
  }

  private drive(dt: number): void {
    if (this.phase === 'ended') return
    const alive = [...this.players.values()].filter((player) => player.alive)
    alive.forEach((player) => {
      if (!player.bot) return
      const others = alive.filter((other) => other !== player && !(player.team && other.team === player.team)).map(({ id, sim }) => ({ id, pos: sim.body.pos, crouched: sim.body.crouched }))
      const orders = this.brainOf(player).think({ map: this.map, sim: player.sim, yaw: player.yaw, pitch: player.pitch, others, smokes: this.smokes, blind: player.blind > 0, mission: this.missionFor(player) }, dt)
      player.ack += 1
      player.yaw = orders.yaw
      player.pitch = orders.pitch
      this.act(player, { ...orders, seq: player.ack, view: this.time })
    })
  }

  private emit(event: NewEvent): void {
    this.events.push({ ...event, id: ++this.eventSeq } as GameEvent)
    if (this.events.length > EVENTS_KEPT) this.events = this.events.slice(-EVENTS_KEPT)
  }

  private leader(): string | null {
    const ranked = [...this.players.values()].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)
    return ranked[0]?.id ?? null
  }

  private end(winner: string | null, team: Team | null = null): void {
    this.phase = 'ended'
    this.winner = winner
    this.winnerTeam = team
    this.clock = 0
    this.grenades = []
    this.revision++
  }

  // Far from everyone alive, so nobody spawns in someone's sights.
  private respawn(player: Player, keep = false): void {
    const others = [...this.players.values()].filter((other) => other.alive && other.id !== player.id).map((other) => other.sim.body.pos)
    const teamSpawns = player.team ? this.map.spawns.filter((spawn) => spawn.team === player.team) : []
    const spawns = teamSpawns.length > 0 ? teamSpawns : this.map.spawns
    const spot = spawns
      .map((spawn) => ({ spawn, room: Math.min(Infinity, ...others.map((pos) => distance(pos, spawn.at))) + this.random() }))
      .sort((a, b) => b.room - a.room)[0]?.spawn ?? { at: [0, 0, 0] as Vec3, yaw: 0 }
    const economy = this.settings.economy
    const keeping = keep && economy
    const loadout = economy ? (keeping ? [...player.sim.arms.loadout] : POOR_LOADOUT) : player.kit.loadout
    const [armor, helmet, defuser] = economy ? [keeping ? player.armor : 0, keeping && player.helmet, keeping && player.defuser] : [player.kit.vest ? MAX_ARMOR : 0, player.kit.helmet, player.kit.defuser]
    player.sim = { body: spawnBody(spot.at), arms: freshArms(loadout) }
    player.armor = armor
    player.helmet = helmet
    player.defuser = defuser && player.team === 'syndicate'
    player.using = false
    player.useFor = 0
    player.blind = 0
    player.spawn = [...spot.at]
    player.buyLeft = BUY_SECONDS
    player.alive = true
    player.health = MAX_HEALTH
    player.respawnIn = 0
    player.protectedFor = SPAWN_PROTECTION_SECONDS
    player.yaw = spot.yaw
    player.pitch = 0
    if (player.bot) {
      this.brainOf(player).reset()
      if (!keeping) this.autoBuy(player)
    }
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
      .concat(this.hostages.filter((hostage) => hostage.alive && !hostage.rescued).map((hostage) => ({ id: `hostage-${hostage.id}`, pos: hostage.pos, crouched: false })))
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
    const lost = weapon.falloff * Math.min(1, distance(origin, result.end) / weapon.range)
    const amount = Math.max(1, Math.round(weapon.damage * (1 - lost) * multiplier(result.victim.zone, weapon.id)))
    const victim = this.players.get(result.victim.id)
    if (victim) return this.damage(victim, amount, shooter, weapon.id, result.victim.zone, origin)
    this.hurtHostage(shooter, result.victim.id, amount, result.victim.zone, origin)
  }

  private hurtHostage(shooter: Player, id: string, amount: number, zone: Zone, from: Vec3): void {
    const hostage = this.hostages.find((candidate) => `hostage-${candidate.id}` === id)
    if (!hostage?.alive || hostage.rescued) return
    hostage.health = Math.max(0, hostage.health - amount)
    this.emit({ kind: 'hit', by: shooter.id, target: id, damage: amount, zone, from: roundVec(from) })
    if (hostage.health > 0) return
    hostage.alive = false
    hostage.leader = null
    hostage.speed = 0
    if (this.settings.economy) shooter.money = Math.max(0, shooter.money - HOSTAGE_PENALTY)
    this.emit({ kind: 'hostage', action: 'killed', by: shooter.id, pos: roundVec(hostage.pos) })
    this.revision++
  }

  private launchGrenade(player: Player, thrown: Throw): void {
    this.grenades.push(launch(++this.grenadeSeq, thrown.weapon, player.id, eyeOf(player.sim.body), thrown.yaw, thrown.pitch, player.sim.body.vel))
    this.emit({ kind: 'throw', by: player.id, weapon: thrown.weapon })
  }

  private flyGrenades(dt: number): void {
    if (this.grenades.length === 0 && this.smokes.length === 0) return
    const flying: Grenade[] = []
    for (const grenade of this.grenades) {
      const next = stepGrenade(grenade, this.map, dt)
      if (isLost(next)) continue
      if (next.fuse > 0) flying.push(next)
      else this.blast(next)
    }
    this.grenades = flying
    this.smokes.forEach((smoke) => (smoke.age += dt))
    this.smokes = this.smokes.filter((smoke) => smoke.age < SMOKE_SECONDS)
  }

  private blast({ weapon, pos, owner }: Grenade): void {
    this.emit({ kind: 'blast', weapon, pos: roundVec(pos) })
    if (weapon === 'smoke') {
      this.smokes.push({ id: ++this.grenadeSeq, pos: [...pos], age: 0 })
      return
    }
    const solids = solidsOf(this.map)
    const source: Vec3 = [pos[0], pos[1] + 0.15, pos[2]]
    const thrower = this.players.get(owner) ?? null
    this.players.forEach((player) => {
      if (!player.alive) return
      const body: Vec3 = [player.sim.body.pos[0], player.sim.body.pos[1] + 1, player.sim.body.pos[2]]
      const range = distance(source, body)
      const limit = weapon === 'frag' ? FRAG_RADIUS : FLASH_RANGE
      if (range > limit) return
      const dir: Vec3 = [(body[0] - source[0]) / (range || 1), (body[1] - source[1]) / (range || 1), (body[2] - source[2]) / (range || 1)]
      if (range > 0.2 && raycast(source, dir, solids, range)) return
      if (weapon === 'frag') {
        this.damage(player, Math.round(FRAG_DAMAGE * (1 - range / FRAG_RADIUS)), thrower, 'frag', 'body', source)
        return
      }
      const look = direction(player.yaw, player.pitch)
      const facing = (look[0] * -dir[0] + look[1] * -dir[1] + look[2] * -dir[2] + 1) / 2
      player.blind = Math.max(player.blind, FLASH_MAX_SECONDS * (0.2 + 0.8 * facing) * (1 - 0.5 * (range / FLASH_RANGE)))
    })
  }

  // Free in the warm-up and when weapons are free; otherwise paid for, near the spawn, a while after it.
  private canBuy(player: Player): boolean {
    if (this.phase === 'lobby') return true
    const here = player.sim.body.pos
    return player.buyLeft > 0 && Math.hypot(here[0] - player.spawn[0], here[2] - player.spawn[2]) <= BUY_RADIUS
  }

  buy(id: string, item: Item): boolean {
    const player = this.players.get(id)
    if (!player || !player.alive || this.phase === 'ended' || !this.canBuy(player)) return false
    const free = !this.settings.economy || this.phase === 'lobby'
    const arms = player.sim.arms
    let price: number
    if (item === 'vest') price = VEST_PRICE
    else if (item === 'helmet') price = HELMET_PRICE
    else if (item === 'kit') price = DEFUSER_PRICE
    else if ((WEAPON_IDS as readonly string[]).includes(item)) price = WEAPONS[item].price
    else return false
    if (!free && player.money < price) return false
    if (item === 'vest' && player.armor >= MAX_ARMOR) return false
    if (item === 'helmet' && player.helmet) return false
    if (item === 'kit' && (player.defuser || player.team !== 'syndicate' || this.mode !== 'bomb')) return false
    if (item !== 'vest' && item !== 'helmet' && item !== 'kit') {
      const slot = WEAPONS[item].slot
      if (item === 'knife' || arms.loadout[slot] === item || (isGrenade(item) && arms.loadout[slot])) return false
      player.sim = { ...player.sim, arms: give(arms, item) }
      if (!this.settings.economy) player.kit.loadout[slot] = item
    } else if (item === 'kit') {
      player.defuser = true
      if (!this.settings.economy) player.kit.defuser = true
    } else if (item === 'vest') {
      player.armor = MAX_ARMOR
      if (!this.settings.economy) player.kit.vest = true
    } else {
      player.helmet = true
      if (!this.settings.economy) player.kit.helmet = true
    }
    if (!free) player.money -= price
    this.revision++
    return true
  }

  // Bots buy a rifle-class weapon they can afford, then armor.
  private autoBuy(bot: Player): void {
    const pool: WeaponId[] = ['rifle', 'kestrel', 'wasp', 'gnat', 'bulwark', 'marauder', 'anvil']
    const free = !this.settings.economy || this.phase === 'lobby'
    const affordable = pool.filter((id) => free || WEAPONS[id].price <= bot.money)
    const pick = affordable[Math.floor(this.random() * affordable.length)]
    if (pick) this.buy(bot.id, pick)
    this.buy(bot.id, 'vest')
    this.buy(bot.id, 'helmet')
    if (this.random() < 0.5) this.buy(bot.id, 'frag')
    if (this.random() < 0.4) this.buy(bot.id, 'flash')
    bot.sim.arms.slot = bestSlot(bot.sim.arms.loadout)
    bot.sim.arms.draw = 0
  }

  private startRound(): void {
    const first = this.round === null
    const survivors = new Set(first ? [] : this.roster().filter((player) => player.alive).map((player) => player.id))
    this.round = { number: (this.round?.number ?? 0) + 1, stage: 'live', winner: null, reason: null }
    this.clock = ROUND_SECONDS
    this.grenades = []
    this.smokes = []
    this.roster().forEach((player) => player.connected && this.respawn(player, survivors.has(player.id)))
    this.bomb = noBomb()
    this.plantSite = null
    if (this.mode === 'bomb') this.armBomb()
    this.hostages = this.mode === 'hostage' ? this.placeHostages() : []
    this.revision++
  }

  private armBomb(): void {
    const carriers = this.roster().filter((player) => player.team === 'vanguard' && player.alive)
    const carrier = carriers[Math.floor(this.random() * carriers.length)]
    if (carrier) this.bomb = { state: 'carried', carrier: carrier.id, pos: [...carrier.sim.body.pos], site: null, fuse: 0 }
    const sites = this.map.sites ?? []
    this.plantSite = sites[Math.floor(this.random() * sites.length)]?.id ?? null
  }

  private stepRound(dt: number): void {
    const round = this.round!
    this.clock = Math.max(0, this.clock - dt)
    if (round.stage === 'over') {
      if (this.clock === 0) this.nextRound()
      return
    }
    if (this.mode === 'bomb') this.stepBomb(dt)
    if (this.mode === 'hostage') this.stepHostages(dt)
    const verdict = this.judge()
    if (verdict) this.finishRound(verdict.team, verdict.reason)
  }

  private teamAlive(team: Team): number {
    return this.roster().filter((player) => player.team === team && player.alive).length
  }

  private judge(): { team: Team; reason: RoundReason } | null {
    const present = (team: Team) => this.roster().some((player) => player.team === team && player.connected)
    const versus = present('vanguard') && present('syndicate')
    const bomb = this.bomb
    if (bomb.state === 'exploded') return { team: 'vanguard', reason: 'exploded' }
    if (bomb.state === 'defused') return { team: 'syndicate', reason: 'defused' }
    if (this.hostages.some((hostage) => hostage.rescued)) return { team: 'vanguard', reason: 'rescued' }
    if (versus && this.teamAlive('syndicate') === 0) return { team: 'vanguard', reason: 'eliminated' }
    if (versus && this.teamAlive('vanguard') === 0 && bomb.state !== 'planted') return { team: 'syndicate', reason: 'eliminated' }
    if (this.clock === 0 && bomb.state !== 'planted') return { team: 'syndicate', reason: 'time' }
    return null
  }

  private finishRound(team: Team, reason: RoundReason): void {
    const round = this.round!
    round.stage = 'over'
    round.winner = team
    round.reason = reason
    this.scores[team]++
    this.played++
    this.clock = ROUND_PAUSE_SECONDS
    if (this.settings.economy) this.players.forEach((player) => player.connected && (player.money = Math.min(MAX_MONEY, player.money + (player.team === team ? WIN_BONUS : LOSS_BONUS))))
    this.emit({ kind: 'round', number: round.number, winner: team, reason })
    this.revision++
    if (this.scores[team] >= this.settings.rounds) this.end(null, team)
  }

  private nextRound(): void {
    if (this.played === this.settings.rounds) this.swapSides()
    this.startRound()
  }

  private swapSides(): void {
    this.players.forEach((player) => player.team && (player.team = otherTeam(player.team)))
    this.scores = { vanguard: this.scores.syndicate, syndicate: this.scores.vanguard }
  }

  private dropBomb(player: Player): void {
    if (this.bomb.state !== 'carried' || this.bomb.carrier !== player.id) return
    this.bomb = { ...this.bomb, state: 'dropped', carrier: null, pos: [...player.sim.body.pos] }
    this.emit({ kind: 'bomb', action: 'drop', by: player.id, pos: roundVec(this.bomb.pos) })
  }

  private stepBomb(dt: number): void {
    const bomb = this.bomb
    const sites = this.map.sites ?? []
    if (bomb.state === 'carried') {
      const carrier = this.players.get(bomb.carrier ?? '')
      if (carrier?.alive) bomb.pos = [...carrier.sim.body.pos]
    }
    if (bomb.state === 'dropped') {
      const taker = this.roster().find((player) => player.alive && player.team === 'vanguard' && distance(player.sim.body.pos, bomb.pos) <= PICKUP_RANGE)
      if (taker) {
        bomb.state = 'carried'
        bomb.carrier = taker.id
        this.emit({ kind: 'bomb', action: 'pickup', by: taker.id, pos: roundVec(bomb.pos) })
      }
    }
    this.roster().forEach((player) => {
      if (!player.alive || !player.using || !still(player)) return void (player.useFor = 0)
      if (bomb.state === 'carried' && bomb.carrier === player.id) {
        const site = sites.find((candidate) => Math.hypot(candidate.at[0] - player.sim.body.pos[0], candidate.at[2] - player.sim.body.pos[2]) <= candidate.radius)
        if (!site) return void (player.useFor = 0)
        player.useFor += dt
        if (player.useFor >= PLANT_SECONDS) this.plant(player, site)
        return
      }
      if (bomb.state === 'planted' && player.team === 'syndicate' && distance(player.sim.body.pos, bomb.pos) <= USE_RANGE) {
        player.useFor += dt
        if (player.useFor >= (player.defuser ? DEFUSE_KIT_SECONDS : DEFUSE_SECONDS)) this.defuse(player)
        return
      }
      player.useFor = 0
    })
    if (this.bomb.state !== 'planted') return
    this.bomb.fuse = Math.max(0, this.bomb.fuse - dt)
    this.clock = this.bomb.fuse
    if (this.bomb.fuse === 0) this.explode()
  }

  private plant(player: Player, site: Site): void {
    this.bomb = { state: 'planted', carrier: null, pos: [...player.sim.body.pos], site: site.id, fuse: FUSE_SECONDS }
    player.useFor = 0
    this.emit({ kind: 'bomb', action: 'plant', by: player.id, pos: roundVec(this.bomb.pos) })
    this.revision++
  }

  private defuse(player: Player): void {
    this.bomb.state = 'defused'
    player.useFor = 0
    this.emit({ kind: 'bomb', action: 'defuse', by: player.id, pos: roundVec(this.bomb.pos) })
    this.revision++
  }

  private explode(): void {
    const source = this.bomb.pos
    this.bomb.state = 'exploded'
    this.emit({ kind: 'bomb', action: 'explode', by: null, pos: roundVec(source) })
    this.players.forEach((player) => {
      const range = distance(player.sim.body.pos, source)
      if (player.alive && range <= BLAST_RADIUS) this.damage(player, Math.round(BLAST_DAMAGE * (1 - range / BLAST_RADIUS)), null, null, 'body', source)
    })
    this.revision++
  }

  private progressOf(player: Player): number {
    if (this.round?.stage !== 'live' || player.useFor <= 0) return 0
    if (this.mode === 'hostage') return Math.min(1, player.useFor / HOSTAGE_USE_SECONDS)
    const total = this.bomb.state === 'planted' ? (player.defuser ? DEFUSE_KIT_SECONDS : DEFUSE_SECONDS) : PLANT_SECONDS
    return Math.min(1, player.useFor / total)
  }

  private objectiveView(): ObjectiveView | null {
    if (this.mode === 'hostage' && this.round) return { kind: 'hostage', hostages: this.hostages.map((hostage) => ({ id: hostage.id, state: stateOf(hostage), leader: hostage.leader, pos: roundVec(hostage.pos) })) }
    if (this.mode === 'flag' && this.phase !== 'lobby') return { kind: 'flag', flags: this.flags.map((flag) => ({ team: flag.team, state: flagStateOf(flag), carrier: flag.carrier, pos: roundVec(flag.pos) })) }
    if (this.mode !== 'bomb' || !this.round) return null
    const { state, pos, carrier, site, fuse } = this.bomb
    return { kind: 'bomb', state, pos: roundVec(pos), carrier, site, fuse: Math.ceil(fuse) }
  }

  private placeFlags(): Flag[] {
    const flags = this.map.flags ?? {}
    return (['vanguard', 'syndicate'] as const).flatMap((team) => (flags[team] ? [freshFlag(team, flags[team]!)] : []))
  }

  private timeUp(): void {
    if (this.mode !== 'flag') return this.end(this.leader())
    const { vanguard, syndicate } = this.scores
    this.end(null, vanguard === syndicate ? null : vanguard > syndicate ? 'vanguard' : 'syndicate')
  }

  private dropFlag(player: Player): void {
    const flag = this.flags.find((candidate) => candidate.carrier === player.id)
    if (!flag) return
    flag.carrier = null
    flag.dropped = 0
    flag.pos = [...player.sim.body.pos]
    this.emit({ kind: 'flag', action: 'dropped', team: flag.team, by: player.id, pos: roundVec(flag.pos) })
    this.revision++
  }

  private stepFlags(dt: number): void {
    const near = (player: Player, at: Vec3) => Math.hypot(player.sim.body.pos[0] - at[0], player.sim.body.pos[2] - at[2]) <= FLAG_TOUCH_RANGE && Math.abs(player.sim.body.pos[1] - at[1]) < 2.5
    this.flags.forEach((flag) => {
      const carrier = flag.carrier ? this.players.get(flag.carrier) : undefined
      if (carrier?.alive) flag.pos = [...carrier.sim.body.pos]
      if (flag.dropped >= 0) {
        flag.dropped += dt
        if (flag.dropped >= FLAG_RETURN_SECONDS || flag.pos[1] < KILL_DEPTH + 5) {
          sendHome(flag)
          this.emit({ kind: 'flag', action: 'returned', team: flag.team, by: null, pos: roundVec(flag.pos) })
        }
      }
    })
    this.roster().forEach((player) => {
      if (!player.alive || !player.team) return
      const own = this.flags.find((flag) => flag.team === player.team)
      const enemy = this.flags.find((flag) => flag.team !== player.team)
      if (own && flagStateOf(own) === 'dropped' && near(player, own.pos)) {
        sendHome(own)
        this.emit({ kind: 'flag', action: 'returned', team: own.team, by: player.id, pos: roundVec(own.pos) })
        this.revision++
      }
      if (enemy && !enemy.carrier && near(player, enemy.pos)) {
        enemy.carrier = player.id
        enemy.dropped = -1
        this.emit({ kind: 'flag', action: 'taken', team: enemy.team, by: player.id, pos: roundVec(enemy.pos) })
        this.revision++
      }
      if (own && enemy && enemy.carrier === player.id && flagStateOf(own) === 'home' && near(player, own.home)) this.capture(player, enemy)
    })
  }

  private capture(player: Player, flag: Flag): void {
    const team = player.team!
    sendHome(flag)
    this.scores[team]++
    this.emit({ kind: 'flag', action: 'captured', team: flag.team, by: player.id, pos: roundVec(flag.home) })
    this.revision++
    if (this.scores[team] >= CAPTURE_LIMIT) this.end(null, team)
  }

  // Where a player stands among their teammates, to share out roles and posts.
  private teamIndex(player: Player): number {
    return this.roster().filter((other) => other.team === player.team).indexOf(player)
  }

  private flagMission(player: Player): Mission | null {
    const own = this.flags.find((flag) => flag.team === player.team)
    const enemy = this.flags.find((flag) => flag.team !== player.team)
    if (!own || !enemy) return null
    if (enemy.carrier === player.id) return { goal: own.home, radius: 0.8, hold: false }
    if (flagStateOf(own) !== 'home') return { goal: own.pos, radius: 0.8, hold: false }
    if (this.teamIndex(player) % 2 === 1) return { goal: own.home, radius: 6, hold: false }
    return { goal: enemy.pos, radius: 0.8, hold: false }
  }

  private placeHostages(): Hostage[] {
    const spots = [...(this.map.hostages ?? [])].sort(() => this.random() - 0.5)
    const count = Math.min(spots.length, 2 + Math.floor(this.random() * 3))
    return spots.slice(0, count).map((spot, index) => freshHostage(index, spot, this.random() * Math.PI * 2 - Math.PI))
  }

  private hostageViews(): PlayerView[] {
    return this.hostages
      .filter((hostage) => hostage.alive && !hostage.rescued)
      .map((hostage) => ({ id: `hostage-${hostage.id}`, pos: roundVec(hostage.pos), yaw: Math.round(hostage.yaw * 1000) / 1000, pitch: 0, crouched: false, alive: true, weapon: 'knife', speed: Math.round(hostage.speed * 100) / 100, hostage: true }))
  }

  private stepHostages(dt: number): void {
    const zones = this.map.rescueZones ?? []
    this.hostages.forEach((hostage) => {
      if (!hostage.alive || hostage.rescued) return
      const leader = hostage.leader ? this.players.get(hostage.leader) : undefined
      if (hostage.leader && !leader?.alive) {
        hostage.leader = null
        hostage.trail = []
        hostage.speed = 0
      }
      if (leader?.alive && hostage.leader) follow(hostage, leader.sim.body.pos, dt)
      if (!hostage.leader || !zones.some(({ at, radius }) => Math.hypot(at[0] - hostage.pos[0], at[2] - hostage.pos[2]) <= radius)) return
      hostage.rescued = true
      hostage.leader = null
      this.emit({ kind: 'hostage', action: 'rescued', by: leader?.id ?? null, pos: roundVec(hostage.pos) })
      this.revision++
    })
    this.roster().forEach((player) => {
      const free = this.hostages.find((hostage) => hostage.alive && !hostage.rescued && !hostage.leader && distance(hostage.pos, player.sim.body.pos) <= USE_RANGE)
      if (!player.alive || player.team !== 'vanguard' || !player.using || !still(player) || !free) return void (player.useFor = 0)
      player.useFor += dt
      if (player.useFor < HOSTAGE_USE_SECONDS) return
      free.leader = player.id
      free.trail = []
      player.useFor = 0
      this.emit({ kind: 'hostage', action: 'taken', by: player.id, pos: roundVec(free.pos) })
      this.revision++
    })
  }

  private hostageMission(player: Player): Mission | null {
    const live = this.hostages.filter((hostage) => hostage.alive && !hostage.rescued)
    const zones = this.map.rescueZones ?? []
    const nearestZone = (from: Vec3) => [...zones].sort((a, b) => distance(a.at, from) - distance(b.at, from))[0]
    const pos = player.sim.body.pos
    if (player.team === 'vanguard') {
      const led = live.find((hostage) => hostage.leader === player.id)
      if (led) {
        const zone = nearestZone(led.pos)
        return zone ? { goal: zone.at, radius: 1.5, hold: false } : null
      }
      const free = live.filter((hostage) => !hostage.leader).sort((a, b) => distance(a.pos, pos) - distance(b.pos, pos))[0]
      if (free) return { goal: free.pos, radius: 1.2, hold: true }
      const zone = nearestZone(pos)
      return zone ? { goal: zone.at, radius: 8, hold: false } : null
    }
    if (live.some((hostage) => hostage.leader)) {
      const zone = nearestZone(pos)
      return zone ? { goal: zone.at, radius: 6, hold: false } : null
    }
    const guarded = live[this.teamIndex(player) % Math.max(1, live.length)]
    return guarded ? { goal: guarded.pos, radius: 5, hold: false } : null
  }

  // What a bot is meant to do besides fighting.
  private missionFor(player: Player): Mission | null {
    if (!player.team) return null
    if (this.mode === 'flag') return this.phase === 'playing' ? this.flagMission(player) : null
    if (this.round?.stage !== 'live') return null
    if (this.mode === 'hostage') return this.hostageMission(player)
    if (this.mode !== 'bomb') return null
    const sites = this.map.sites ?? []
    const bomb = this.bomb
    const site = sites.find(({ id }) => id === this.plantSite) ?? sites[0]
    if (player.team === 'vanguard') {
      if (bomb.state === 'carried' && bomb.carrier === player.id && site) return { goal: site.at, radius: Math.min(2.5, site.radius * 0.6), hold: true }
      if (bomb.state === 'dropped') return { goal: bomb.pos, radius: 0.8, hold: false }
      if (bomb.state === 'planted') return { goal: bomb.pos, radius: 7, hold: false }
      return site ? { goal: site.at, radius: site.radius * 1.5, hold: false } : null
    }
    if (bomb.state === 'planted') return { goal: bomb.pos, radius: 1.2, hold: true }
    const elapsed = ROUND_SECONDS - this.clock
    const guarded = sites[(this.teamIndex(player) + Math.floor(elapsed / 30)) % Math.max(1, sites.length)]
    return guarded ? { goal: guarded.at, radius: guarded.radius, hold: false } : null
  }

  private damage(victim: Player, amount: number, attacker: Player | null, weapon: WeaponId | null, zone: Zone | null, from: Vec3): void {
    if (!victim.alive) return
    if (attacker && victim.protectedFor > 0) return
    if (attacker && attacker !== victim && victim.team && victim.team === attacker.team && !this.settings.friendlyFire) return
    if (victim.bot && attacker && attacker !== victim) this.brainOf(victim).hear(attacker.sim.body.pos)
    let dealt = amount
    if (zone && victim.armor > 0 && (zone !== 'head' || victim.helmet)) {
      const soaked = Math.min(victim.armor, Math.round(amount * ARMOR_ABSORPTION))
      victim.armor -= soaked
      dealt = amount - soaked
    }
    victim.health = Math.max(0, victim.health - dealt)
    this.emit({ kind: 'hit', by: attacker?.id ?? victim.id, target: victim.id, damage: dealt, zone: zone ?? 'body', from: roundVec(from) })
    if (victim.health === 0) this.kill(victim, attacker, weapon, zone)
  }

  private kill(victim: Player, killer: Player | null, weapon: WeaponId | null, zone: Zone | null): void {
    victim.alive = false
    victim.health = 0
    victim.respawnIn = this.mode === 'flag' ? FLAG_RESPAWN_SECONDS : RESPAWN_SECONDS
    this.dropBomb(victim)
    this.dropFlag(victim)
    const scored = this.phase === 'playing'
    if (scored) victim.deaths++
    if (scored && killer && killer !== victim) {
      killer.kills++
      if (this.settings.economy && weapon) killer.money = Math.min(MAX_MONEY, killer.money + WEAPONS[weapon].reward)
    }
    this.emit({ kind: 'kill', killer: killer?.id ?? null, victim: victim.id, weapon, zone })
    this.revision++
    if (scored && killer && this.mode === 'deathmatch' && killer.kills >= this.settings.killLimit) this.end(killer.id)
  }
}
