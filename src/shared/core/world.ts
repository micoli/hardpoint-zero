import { Brain, SKILLS } from '../bot/brain'
import { BOT_NAMES } from '../bot/names'
import { mapOf, solidsOf, type GameMap } from '../map/map'
import { raycast } from '../physics/box'
import { sanitizeCmd, type Cmd } from './cmd'
import {
  ARMOR_ABSORPTION,
  BUY_RADIUS,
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
import type { GameEvent, Item, Phase, PlayerView, RosterEntry, Snapshot } from './types'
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
  kit: { loadout: Loadout; vest: boolean; helmet: boolean }
  spawn: Vec3
  buyLeft: number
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
  grenadeSeq: number
  grenades: Grenade[]
  smokes: Smoke[]
  players: Player[]
}

type NewEvent = GameEvent extends infer E ? (E extends GameEvent ? Omit<E, 'id'> : never) : never

export const cleanName = (name: unknown) => (typeof name === 'string' ? name.replace(/\s+/g, ' ').trim().slice(0, NAME_LENGTH) : '')

export const seedOf = (id: string) => hashString(id)

const multiplier = (zone: Zone, weapon: WeaponId) => (zone === 'head' ? WEAPONS[weapon].headMultiplier : zone === 'legs' ? LEG_MULTIPLIER : 1)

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
      kit: { loadout: [...FREE_LOADOUT], vest: false, helmet: false },
      spawn: [0, 0, 0],
      buyLeft: 0,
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
    this.syncBots()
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
      if (player.id === id || player.bot) return
      player.connected = false
      player.alive = false
    })
  }

  configure(changes: Partial<Settings>): void {
    if (this.phase !== 'lobby') return
    const before = this.settings.map
    this.settings = sanitizeSettings(changes, this.settings)
    if (this.settings.map !== before) this.players.forEach((player) => player.connected && this.respawn(player))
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
    this.grenades = []
    this.smokes = []
    this.players.forEach((player) => {
      player.kills = 0
      player.deaths = 0
      player.money = this.settings.startMoney
      player.kit = { loadout: [...FREE_LOADOUT], vest: false, helmet: false }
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
      if (player.alive || !player.connected || this.phase === 'ended') return
      player.respawnIn -= dt
      if (player.respawnIn <= 0) this.respawn(player)
    })
    this.flyGrenades(dt)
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
      roster: this.roster().map(({ id, name, color, connected, kills, deaths, bot }): RosterEntry => ({ id, name, color, connected, kills, deaths, bot })),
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
    world.revision = save.revision
    world.eventSeq = save.eventSeq
    world.joins = save.joins
    world.grenadeSeq = save.grenadeSeq ?? 0
    world.grenades = save.grenades ?? []
    world.smokes = save.smokes ?? []
    save.players.forEach((player) => world.players.set(player.id, { ...player, bot: player.bot === true, ack: 0, budget: MAX_BUDGET }))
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
      const others = alive.filter((other) => other !== player).map(({ id, sim }) => ({ id, pos: sim.body.pos, crouched: sim.body.crouched }))
      const orders = this.brainOf(player).think({ map: this.map, sim: player.sim, yaw: player.yaw, pitch: player.pitch, others, smokes: this.smokes, blind: player.blind > 0 }, dt)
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

  private end(winner: string | null): void {
    this.phase = 'ended'
    this.winner = winner
    this.clock = 0
    this.grenades = []
    this.revision++
  }

  // Far from everyone alive, so nobody spawns in someone's sights.
  private respawn(player: Player): void {
    const others = [...this.players.values()].filter((other) => other.alive && other.id !== player.id).map((other) => other.sim.body.pos)
    const spawns = this.map.spawns
    const spot = spawns
      .map((spawn) => ({ spawn, room: Math.min(Infinity, ...others.map((pos) => distance(pos, spawn.at))) + this.random() }))
      .sort((a, b) => b.room - a.room)[0]?.spawn ?? { at: [0, 0, 0] as Vec3, yaw: 0 }
    const economy = this.settings.economy
    player.sim = { body: spawnBody(spot.at), arms: freshArms(economy ? POOR_LOADOUT : player.kit.loadout) }
    player.armor = !economy && player.kit.vest ? MAX_ARMOR : 0
    player.helmet = !economy && player.kit.helmet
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
      this.autoBuy(player)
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
    const lost = weapon.falloff * Math.min(1, distance(origin, result.end) / weapon.range)
    const amount = Math.max(1, Math.round(weapon.damage * (1 - lost) * multiplier(result.victim.zone, weapon.id)))
    this.damage(victim, amount, shooter, weapon.id, result.victim.zone, origin)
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
    else if ((WEAPON_IDS as readonly string[]).includes(item)) price = WEAPONS[item].price
    else return false
    if (!free && player.money < price) return false
    if (item === 'vest' && player.armor >= MAX_ARMOR) return false
    if (item === 'helmet' && player.helmet) return false
    if (item !== 'vest' && item !== 'helmet') {
      const slot = WEAPONS[item].slot
      if (item === 'knife' || arms.loadout[slot] === item || (isGrenade(item) && arms.loadout[slot])) return false
      player.sim = { ...player.sim, arms: give(arms, item) }
      if (!this.settings.economy) player.kit.loadout[slot] = item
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

  private damage(victim: Player, amount: number, attacker: Player | null, weapon: WeaponId | null, zone: Zone | null, from: Vec3): void {
    if (!victim.alive) return
    if (attacker && victim.protectedFor > 0) return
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
    victim.respawnIn = RESPAWN_SECONDS
    const scored = this.phase === 'playing'
    if (scored) victim.deaths++
    if (scored && killer && killer !== victim) {
      killer.kills++
      if (this.settings.economy && weapon) killer.money = Math.min(MAX_MONEY, killer.money + WEAPONS[weapon].reward)
    }
    this.emit({ kind: 'kill', killer: killer?.id ?? null, victim: victim.id, weapon, zone })
    this.revision++
    if (scored && killer && killer.kills >= this.settings.killLimit) this.end(killer.id)
  }
}
