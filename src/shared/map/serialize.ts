import type { GameMap } from './map'

const compact = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(compact).join(', ')}]`
  if (value && typeof value === 'object') return `{${Object.entries(value).map(([key, item]) => `${JSON.stringify(key)}: ${compact(item)}`).join(', ')}}`
  return JSON.stringify(value)
}

// Keys in the order a map is written; anything else follows.
const ORDER = ['id', 'name', 'modes', 'sky', 'ground', 'blocks', 'props', 'spawns', 'sites', 'rescueZones', 'hostages', 'flags']

const LISTS = ['blocks', 'props', 'spawns', 'sites', 'rescueZones']

// One line per block, prop, spawn, site and zone, so that a map reads and diffs well.
export const serializeMap = (map: GameMap): string => {
  const known = ORDER.filter((key) => key in map && (map as unknown as Record<string, unknown>)[key] !== undefined)
  const extra = Object.keys(map).filter((key) => !ORDER.includes(key))
  const lines = [...known, ...extra].map((key) => {
    const value = (map as unknown as Record<string, unknown>)[key]
    if (!LISTS.includes(key) || !Array.isArray(value)) return `  ${JSON.stringify(key)}: ${compact(value)}`
    return `  ${JSON.stringify(key)}: [\n${value.map((item) => `    ${compact(item)}`).join(',\n')}\n  ]`
  })
  return `{\n${lines.join(',\n')}\n}\n`
}
