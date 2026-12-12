import { DEFAULT_MAP, MAPS, MODES, type GameMode } from '../map/map'

export const BOT_DIFFICULTIES = ['easy', 'normal', 'hard'] as const

export type BotDifficulty = (typeof BOT_DIFFICULTIES)[number]

export interface Settings {
  map: string
  mode: GameMode
  // Rounds a team wins to take a round-based match.
  rounds: number
  friendlyFire: boolean
  killLimit: number
  minutes: number
  aimAssist: boolean
  // Bots fill the match up to this many, leaving room for players who join.
  bots: number
  botDifficulty: BotDifficulty
  // Weapons cost money, earned by kills; otherwise the loadout is free.
  economy: boolean
  startMoney: number
}

export const SETTING_CHOICES = {
  killLimit: [10, 20, 30, 50],
  rounds: [2, 4, 8, 12],
  minutes: [5, 10, 15, 20],
  bots: [0, 1, 2, 3, 4, 5, 7, 9],
  startMoney: [800, 2000, 5000, 16000],
} as const

export const DEFAULT_SETTINGS: Settings = { map: DEFAULT_MAP, mode: 'deathmatch', rounds: 8, friendlyFire: false, killLimit: 30, minutes: 10, aimAssist: true, bots: 0, botDifficulty: 'normal', economy: false, startMoney: 2000 }

const pick = <T>(value: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(value as T) ? (value as T) : fallback)

// Only known values get through: a guest cannot set anything, and a replica may come from an older version.
export const sanitizeSettings = (changes: Partial<Settings>, current: Settings): Settings => ({
  map: pick(changes.map, Object.keys(MAPS), current.map),
  mode: pick(changes.mode, MODES, current.mode),
  rounds: pick(changes.rounds, SETTING_CHOICES.rounds, current.rounds),
  friendlyFire: typeof changes.friendlyFire === 'boolean' ? changes.friendlyFire : current.friendlyFire,
  killLimit: pick(changes.killLimit, SETTING_CHOICES.killLimit, current.killLimit),
  minutes: pick(changes.minutes, SETTING_CHOICES.minutes, current.minutes),
  aimAssist: typeof changes.aimAssist === 'boolean' ? changes.aimAssist : current.aimAssist,
  bots: pick(changes.bots, SETTING_CHOICES.bots, current.bots),
  botDifficulty: pick(changes.botDifficulty, BOT_DIFFICULTIES, current.botDifficulty),
  economy: typeof changes.economy === 'boolean' ? changes.economy : current.economy,
  startMoney: pick(changes.startMoney, SETTING_CHOICES.startMoney, current.startMoney),
})
