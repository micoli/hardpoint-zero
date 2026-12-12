import type { Team } from '../shared/core/teams'
import type { Loadout, WeaponId } from '../shared/core/weapons'

export interface KillEntry {
  id: number
  killer: string | null
  victim: string
  weapon: WeaponId | null
  head: boolean
}

export interface DamageMark {
  id: number
  // Direction the damage came from, in radians clockwise from straight ahead.
  angle: number
}

export interface HudState {
  locked: boolean
  alive: boolean
  health: number
  respawnIn: number
  protectedFor: number
  weapon: WeaponId
  ammo: number
  reserve: number
  reloading: boolean
  money: number
  armor: number
  helmet: boolean
  // Seconds of flash blindness left, and how long the last flash lasted.
  blind: number
  scoped: boolean
  scopeFov: number
  canBuy: boolean
  buying: boolean
  economy: boolean
  team: Team | null
  // In a round-based mode the dead wait for the next round.
  roundBased: boolean
  carrying: boolean
  defuser: boolean
  // What holding the use key would do here, and how far it has got.
  hint: 'plant' | 'defuse' | 'rescue' | null
  // A defuse kit can be bought.
  canDefuse: boolean
  progress: number
  loadout: Loadout
  slot: number
  // Crosshair gap, in pixels.
  spread: number
  killFeed: KillEntry[]
  hit: { id: number; head: boolean; kill: boolean }
  damage: DamageMark[]
  scoreboard: boolean
  killedBy: string | null
  fps: number
  ping: number | null
}

export const INITIAL_HUD: HudState = {
  locked: false,
  alive: false,
  health: 0,
  respawnIn: 0,
  protectedFor: 0,
  weapon: 'rifle',
  ammo: 0,
  reserve: 0,
  reloading: false,
  money: 0,
  armor: 0,
  helmet: false,
  blind: 0,
  scoped: false,
  scopeFov: 0,
  canBuy: false,
  buying: false,
  economy: false,
  team: null,
  roundBased: false,
  carrying: false,
  defuser: false,
  hint: null,
  canDefuse: false,
  progress: 0,
  loadout: [null, null, null, null, null, null],
  slot: 0,
  spread: 6,
  killFeed: [],
  hit: { id: 0, head: false, kill: false },
  damage: [],
  scoreboard: false,
  killedBy: null,
  fps: 0,
  ping: null,
}

// Fed every frame by the game, read by the interface: only real changes wake React up.
export class HudStore {
  private state: HudState = INITIAL_HUD
  private readonly listeners = new Set<() => void>()

  get = (): HudState => this.state

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }

  set(changes: Partial<HudState>): void {
    const changed = (Object.keys(changes) as (keyof HudState)[]).some((key) => changes[key] !== this.state[key])
    if (!changed) return
    this.state = { ...this.state, ...changes }
    this.listeners.forEach((listener) => listener())
  }
}
