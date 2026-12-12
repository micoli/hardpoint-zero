import type { BombState } from './bomb'
import type { FlagState } from './flags'
import type { HostageState } from './hostages'
import type { PlayerSim } from './player'
import type { Settings } from './settings'
import type { Vec3 } from './vec'
import type { GrenadeId, WeaponId } from './weapons'
import type { Zone } from './hitboxes'
import type { Team } from './teams'

export type Phase = 'lobby' | 'playing' | 'ended'

export interface RosterEntry {
  id: string
  name: string
  color: string
  skin: string | null
  connected: boolean
  kills: number
  deaths: number
  bot: boolean
  team: Team | null
}

// What everyone sees of a player, interpolated by the others.
export interface PlayerView {
  id: string
  pos: Vec3
  yaw: number
  pitch: number
  crouched: boolean
  alive: boolean
  weapon: WeaponId
  // Horizontal speed, for the walking animation and footsteps.
  speed: number
  // A hostage is drawn like a player, unarmed.
  hostage?: boolean
}

export interface SelfState {
  sim: PlayerSim
  alive: boolean
  health: number
  respawnIn: number
  protectedFor: number
  money: number
  armor: number
  helmet: boolean
  // Seconds of blindness left after a flash.
  blind: number
  // Whether the buy menu works where the player stands.
  canBuy: boolean
  team: Team | null
  defuser: boolean
  // Carrying the bomb.
  carrying: boolean
  // How far the use key has taken the plant or the defuse, from 0 to 1.
  progress: number
}

export interface GrenadeView {
  id: number
  weapon: GrenadeId
  pos: Vec3
}

export interface SmokeView {
  id: number
  pos: Vec3
  age: number
}

export type Item = WeaponId | 'vest' | 'helmet' | 'kit'

export type RoundReason = 'exploded' | 'defused' | 'eliminated' | 'time' | 'rescued'

export interface RoundView {
  number: number
  stage: 'live' | 'over'
  winner: Team | null
  reason: RoundReason | null
}

export interface HostageView {
  id: number
  state: HostageState
  leader: string | null
  pos: Vec3
}

export interface FlagView {
  team: Team
  state: FlagState
  carrier: string | null
  pos: Vec3
}

export type ObjectiveView =
  | { kind: 'bomb'; state: BombState; pos: Vec3; carrier: string | null; site: string | null; fuse: number }
  | { kind: 'hostage'; hostages: HostageView[] }
  | { kind: 'flag'; flags: FlagView[] }

export type GameEvent = { id: number } & (
  | { kind: 'shot'; by: string; weapon: WeaponId; from: Vec3; to: Vec3; normal: Vec3 | null; victim: string | null }
  | { kind: 'hit'; by: string; target: string; damage: number; zone: Zone; from: Vec3 }
  | { kind: 'kill'; killer: string | null; victim: string; weapon: WeaponId | null; zone: Zone | null }
  | { kind: 'spawn'; player: string; yaw: number }
  | { kind: 'blast'; weapon: GrenadeId; pos: Vec3 }
  | { kind: 'throw'; by: string; weapon: GrenadeId }
  | { kind: 'bomb'; action: 'plant' | 'defuse' | 'explode' | 'drop' | 'pickup'; by: string | null; pos: Vec3 }
  | { kind: 'hostage'; action: 'taken' | 'killed' | 'rescued'; by: string | null; pos: Vec3 }
  | { kind: 'flag'; action: 'taken' | 'dropped' | 'returned' | 'captured'; team: Team; by: string | null; pos: Vec3 }
  | { kind: 'round'; number: number; winner: Team; reason: RoundReason }
)

export type GameEventKind = GameEvent['kind']

export interface Snapshot {
  time: number
  selfId: string
  host: string
  // Last command of this player the host has run.
  ack: number
  phase: Phase
  resumes: number
  settings: Settings
  // Seconds left in the match, or 0 outside one.
  clock: number
  winner: string | null
  winnerTeam: Team | null
  scores: Record<Team, number>
  round: RoundView | null
  objective: ObjectiveView | null
  roster: RosterEntry[]
  players: PlayerView[]
  self: SelfState | null
  grenades: GrenadeView[]
  smokes: SmokeView[]
  events: GameEvent[]
}

export type Action = { kind: 'rename'; name: string } | { kind: 'skin'; skin: string } | { kind: 'buy'; item: Item }
