import type { PlayerSim } from './player'
import type { Settings } from './settings'
import type { Vec3 } from './vec'
import type { WeaponId } from './weapons'
import type { Zone } from './hitboxes'

export type Phase = 'lobby' | 'playing' | 'ended'

export interface RosterEntry {
  id: string
  name: string
  color: string
  connected: boolean
  kills: number
  deaths: number
  bot: boolean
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
}

export interface SelfState {
  sim: PlayerSim
  alive: boolean
  health: number
  respawnIn: number
  protectedFor: number
}

export type GameEvent = { id: number } & (
  | { kind: 'shot'; by: string; weapon: WeaponId; from: Vec3; to: Vec3; normal: Vec3 | null; victim: string | null }
  | { kind: 'hit'; by: string; target: string; damage: number; zone: Zone; from: Vec3 }
  | { kind: 'kill'; killer: string | null; victim: string; weapon: WeaponId | null; zone: Zone | null }
  | { kind: 'spawn'; player: string; yaw: number }
)

export type GameEventKind = GameEvent['kind']

export interface Snapshot {
  time: number
  selfId: string
  host: string
  // Last command of this player the host has run.
  ack: number
  phase: Phase
  settings: Settings
  // Seconds left in the match, or 0 outside one.
  clock: number
  winner: string | null
  roster: RosterEntry[]
  players: PlayerView[]
  self: SelfState | null
  events: GameEvent[]
}

export type Action = { kind: 'rename'; name: string }
