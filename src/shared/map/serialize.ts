import type { GameMap } from './map'

const compact = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(compact).join(', ')}]`
  if (value && typeof value === 'object') return `{${Object.entries(value).map(([key, item]) => `${JSON.stringify(key)}: ${compact(item)}`).join(', ')}}`
  return JSON.stringify(value)
}

const LISTS = ['blocks', 'props', 'spawns', 'sites'] as const

// One line per block, prop, spawn and site, so that a map reads and diffs well.
export const serializeMap = (map: GameMap): string => {
  const { blocks, props, spawns, sites, ...rest } = map
  const entries = Object.entries({ ...rest, blocks, props, spawns, ...(sites ? { sites } : {}) }).filter(([, value]) => value !== undefined)
  const lines = entries.map(([key, value]) => {
    if (!(LISTS as readonly string[]).includes(key) || !Array.isArray(value)) return `  ${JSON.stringify(key)}: ${compact(value)}`
    return `  ${JSON.stringify(key)}: [\n${value.map((item) => `    ${compact(item)}`).join(',\n')}\n  ]`
  })
  return `{\n${lines.join(',\n')}\n}\n`
}
