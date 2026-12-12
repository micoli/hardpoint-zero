import type { Team } from '../core/teams'
import type { Vec3 } from '../core/vec'
import type { Box } from '../physics/box'
import { PROPS, type PropModel } from './props'
import saltworks from './maps/saltworks.json'

export const MATERIALS = ['concrete', 'brick', 'metal', 'wood', 'sand', 'tile'] as const

export type Material = (typeof MATERIALS)[number]

export const MODES = ['deathmatch', 'bomb', 'hostage', 'flag'] as const

export type GameMode = (typeof MODES)[number]

export interface Block extends Box {
  material: Material
}

export interface PropSpot {
  model: PropModel
  at: Vec3
  // Quarter turns around the vertical axis.
  turns: number
}

export interface SpawnSpot {
  at: Vec3
  yaw: number
  // Absent for the free-for-all spots of deathmatch.
  team?: Team
}

export interface Site {
  id: string
  at: Vec3
  radius: number
}

export interface GameMap {
  id: string
  name: string
  modes: GameMode[]
  sky: string
  ground: string
  blocks: Block[]
  props: PropSpot[]
  spawns: SpawnSpot[]
  sites?: Site[]
  hostages?: Vec3[]
  flags?: Partial<Record<Team, Vec3>>
}

export const MAPS: Record<string, GameMap> = Object.fromEntries([saltworks as GameMap].map((map) => [map.id, map]))

export const DEFAULT_MAP = 'saltworks'

export const mapOf = (id: string): GameMap => MAPS[id] ?? MAPS[DEFAULT_MAP]!

export const propBox = ({ model, at, turns }: PropSpot): Box => {
  const [w, h, d] = PROPS[model].size
  const [sx, sz] = turns % 2 === 0 ? [w, d] : [d, w]
  return { min: [at[0] - sx / 2, at[1], at[2] - sz / 2], max: [at[0] + sx / 2, at[1] + h, at[2] + sz / 2] }
}

const solids = new WeakMap<GameMap, Box[]>()

// Everything players collide with and bullets stop on.
export const solidsOf = (map: GameMap): Box[] => {
  const cached = solids.get(map)
  if (cached) return cached
  const boxes = [...map.blocks, ...map.props.filter(({ model }) => PROPS[model].solid).map(propBox)]
  solids.set(map, boxes)
  return boxes
}
