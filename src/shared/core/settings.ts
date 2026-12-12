import { DEFAULT_MAP, MAPS } from '../map/map'

export interface Settings {
  map: string
  killLimit: number
  minutes: number
  aimAssist: boolean
}

export const SETTING_CHOICES = {
  killLimit: [10, 20, 30, 50],
  minutes: [5, 10, 15, 20],
} as const

export const DEFAULT_SETTINGS: Settings = { map: DEFAULT_MAP, killLimit: 30, minutes: 10, aimAssist: true }

const pick = <T>(value: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(value as T) ? (value as T) : fallback)

// Only known values get through: a guest cannot set anything, and a replica may come from an older version.
export const sanitizeSettings = (changes: Partial<Settings>, current: Settings): Settings => ({
  map: pick(changes.map, Object.keys(MAPS), current.map),
  killLimit: pick(changes.killLimit, SETTING_CHOICES.killLimit, current.killLimit),
  minutes: pick(changes.minutes, SETTING_CHOICES.minutes, current.minutes),
  aimAssist: typeof changes.aimAssist === 'boolean' ? changes.aimAssist : current.aimAssist,
})
