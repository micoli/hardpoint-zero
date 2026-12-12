import { detectProfile, INPUT_PROFILES, type InputProfile } from './input/profiles'
import { readItem, writeItem } from './storage'

export const QUALITIES = ['low', 'medium', 'high'] as const
export type Quality = (typeof QUALITIES)[number]

export const CROSSHAIRS = ['cross', 'dot', 'circle'] as const
export type CrosshairShape = (typeof CROSSHAIRS)[number]

export const CROSSHAIR_COLORS = ['#4ade80', '#f8fafc', '#facc15', '#22d3ee', '#f472b6'] as const

export interface HoldModes {
  crouch: 'hold' | 'toggle'
  walk: 'hold' | 'toggle'
  scope: 'hold' | 'toggle'
}

export interface Preferences {
  profile: InputProfile
  sensitivity: Record<InputProfile, number>
  holdModes: Record<InputProfile, HoldModes>
  // Trackpad only: how much of the previous movement carries into the next frame, and how much faster quick swipes turn.
  smoothing: number
  acceleration: number
  invertY: boolean
  fov: number
  crosshair: { shape: CrosshairShape; color: string }
  volume: number
  quality: Quality
  showStats: boolean
}

export const TRACKPAD_PRESETS = { light: 0.6, medium: 1, strong: 1.5, high: 2.2, max: 3 } as const

export type TrackpadPreset = keyof typeof TRACKPAD_PRESETS

export const presetOf = (sensitivity: number): TrackpadPreset | null =>
  (Object.keys(TRACKPAD_PRESETS) as TrackpadPreset[]).find((preset) => Math.abs(TRACKPAD_PRESETS[preset] - sensitivity) < 0.001) ?? null

export const LIMITS = {
  sensitivity: [0.2, 3],
  smoothing: [0, 0.8],
  acceleration: [0, 2],
  fov: [70, 110],
  volume: [0, 1],
} as const

const defaults = (): Preferences => ({
  profile: detectProfile(),
  sensitivity: { mouse: 1, trackpad: 1, touch: 1 },
  holdModes: {
    mouse: { crouch: 'hold', walk: 'hold', scope: 'hold' },
    trackpad: { crouch: 'toggle', walk: 'toggle', scope: 'toggle' },
    touch: { crouch: 'toggle', walk: 'toggle', scope: 'toggle' },
  },
  smoothing: 0.35,
  acceleration: 0.6,
  invertY: false,
  fov: 90,
  crosshair: { shape: 'cross', color: CROSSHAIR_COLORS[0] },
  volume: 0.8,
  quality: 'medium',
  showStats: false,
})

const clamp = (value: unknown, [min, max]: readonly [number, number], fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback

const oneOf = <T>(value: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(value as T) ? (value as T) : fallback)

const holdMode = (value: unknown, fallback: 'hold' | 'toggle') => oneOf(value, ['hold', 'toggle'] as const, fallback)

export const parsePreferences = (json: string | null, fallback = defaults()): Preferences => {
  let saved: Record<string, any> = {}
  try {
    const parsed = json ? JSON.parse(json) : {}
    if (parsed && typeof parsed === 'object') saved = parsed
  } catch {
    saved = {}
  }
  const perProfile = <T>(read: (value: any, profile: InputProfile) => T) =>
    Object.fromEntries(INPUT_PROFILES.map((profile) => [profile, read(saved?.[profile], profile)])) as Record<InputProfile, T>
  return {
    profile: oneOf(saved.profile, INPUT_PROFILES, fallback.profile),
    sensitivity: perProfile((_, profile) => clamp(saved.sensitivity?.[profile], LIMITS.sensitivity, fallback.sensitivity[profile])),
    holdModes: perProfile((_, profile) => ({
      crouch: holdMode(saved.holdModes?.[profile]?.crouch, fallback.holdModes[profile].crouch),
      walk: holdMode(saved.holdModes?.[profile]?.walk, fallback.holdModes[profile].walk),
      scope: holdMode(saved.holdModes?.[profile]?.scope, fallback.holdModes[profile].scope),
    })),
    smoothing: clamp(saved.smoothing, LIMITS.smoothing, fallback.smoothing),
    acceleration: clamp(saved.acceleration, LIMITS.acceleration, fallback.acceleration),
    invertY: typeof saved.invertY === 'boolean' ? saved.invertY : fallback.invertY,
    fov: clamp(saved.fov, LIMITS.fov, fallback.fov),
    crosshair: {
      shape: oneOf(saved.crosshair?.shape, CROSSHAIRS, fallback.crosshair.shape),
      color: oneOf(saved.crosshair?.color, CROSSHAIR_COLORS as readonly string[], fallback.crosshair.color),
    },
    volume: clamp(saved.volume, LIMITS.volume, fallback.volume),
    quality: oneOf(saved.quality, QUALITIES, fallback.quality),
    showStats: typeof saved.showStats === 'boolean' ? saved.showStats : fallback.showStats,
  }
}

const STORAGE_KEY = 'preferences'
let current = parsePreferences(readItem(STORAGE_KEY))
const listeners = new Set<() => void>()

export const getPreferences = (): Preferences => current

export const setPreferences = (changes: Partial<Preferences>) => {
  current = parsePreferences(JSON.stringify({ ...current, ...changes }), current)
  writeItem(STORAGE_KEY, JSON.stringify(current))
  listeners.forEach((listener) => listener())
}

export const resetPreferences = () => {
  current = defaults()
  writeItem(STORAGE_KEY, null)
  listeners.forEach((listener) => listener())
}

export const subscribePreferences = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
