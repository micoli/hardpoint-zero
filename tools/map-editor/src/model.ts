import { TEAMS, type Team } from '../../../src/shared/core/teams'
import type { Vec3 } from '../../../src/shared/core/vec'
import { MATERIALS, MODES, propBox, type GameMap, type GameMode, type Material } from '../../../src/shared/map/map'
import { PROPS, type PropModel } from '../../../src/shared/map/props'

export const TOOLS = ['select', 'block', 'prop', 'spawn', 'site', 'rescue', 'hostage', 'flag'] as const

export type Tool = (typeof TOOLS)[number]

export type Pick =
  | { kind: 'block' | 'prop' | 'spawn' | 'site' | 'rescue' | 'hostage'; index: number }
  | { kind: 'flag'; team: Team }

export interface Field {
  label: string
  value: string | number
  choices?: readonly string[]
  set: (value: string) => void
}

const PICK_RADIUS = 0.8

export const snap = (value: number, step: number) => (step > 0 ? Math.round(value / step) * step : value)

const round = (value: number) => Math.round(value * 1000) / 1000

export const emptyMap = (id: string, name: string): GameMap => ({
  id,
  name,
  modes: ['deathmatch'],
  sky: '#9fc4e0',
  ground: '#c9b38a',
  blocks: [
    { min: [-31, -1, -31], max: [31, 0, 31], material: 'sand' },
    { min: [-31, 0, -31], max: [31, 6, -30], material: 'concrete' },
    { min: [-31, 0, 30], max: [31, 6, 31], material: 'concrete' },
    { min: [-31, 0, -30], max: [-30, 6, 30], material: 'concrete' },
    { min: [30, 0, -30], max: [31, 6, 30], material: 'concrete' },
  ],
  props: [],
  spawns: [],
})

export const positionOf = (map: GameMap, pick: Pick): Vec3 => {
  if (pick.kind === 'flag') return map.flags![pick.team]!
  if (pick.kind === 'block') {
    const { min, max } = map.blocks[pick.index]!
    return [(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2]
  }
  if (pick.kind === 'prop') return map.props[pick.index]!.at
  if (pick.kind === 'spawn') return map.spawns[pick.index]!.at
  if (pick.kind === 'site') return map.sites![pick.index]!.at
  if (pick.kind === 'rescue') return map.rescueZones![pick.index]!.at
  return map.hostages![pick.index]!
}

// The entity under a point seen from above; the top-most block wins among blocks.
export const pickAt = (map: GameMap, x: number, z: number): Pick | null => {
  const near = (at: Vec3) => Math.hypot(at[0] - x, at[2] - z) <= PICK_RADIUS
  for (const team of TEAMS) if (map.flags?.[team] && near(map.flags[team]!)) return { kind: 'flag', team }
  const hostage = map.hostages?.findIndex(near) ?? -1
  if (hostage >= 0) return { kind: 'hostage', index: hostage }
  const site = map.sites?.findIndex(({ at }) => near(at)) ?? -1
  if (site >= 0) return { kind: 'site', index: site }
  const rescue = map.rescueZones?.findIndex(({ at }) => near(at)) ?? -1
  if (rescue >= 0) return { kind: 'rescue', index: rescue }
  const spawn = map.spawns.findIndex(({ at }) => near(at))
  if (spawn >= 0) return { kind: 'spawn', index: spawn }
  const prop = map.props.findIndex((spot) => {
    const { min, max } = propBox(spot)
    return x >= min[0] && x <= max[0] && z >= min[2] && z <= max[2]
  })
  if (prop >= 0) return { kind: 'prop', index: prop }
  let best = -1
  map.blocks.forEach(({ min, max }, index) => {
    if (x < min[0] || x > max[0] || z < min[2] || z > max[2]) return
    if (best < 0 || max[1] >= map.blocks[best]!.max[1]) best = index
  })
  return best >= 0 ? { kind: 'block', index: best } : null
}

export const moveBy = (map: GameMap, pick: Pick, dx: number, dz: number): void => {
  if (pick.kind === 'block') {
    const block = map.blocks[pick.index]!
    block.min = [round(block.min[0] + dx), block.min[1], round(block.min[2] + dz)]
    block.max = [round(block.max[0] + dx), block.max[1], round(block.max[2] + dz)]
    return
  }
  const at = positionOf(map, pick)
  at[0] = round(at[0] + dx)
  at[2] = round(at[2] + dz)
}

export const remove = (map: GameMap, pick: Pick): void => {
  if (pick.kind === 'flag') delete map.flags![pick.team]
  else if (pick.kind === 'block') map.blocks.splice(pick.index, 1)
  else if (pick.kind === 'prop') map.props.splice(pick.index, 1)
  else if (pick.kind === 'spawn') map.spawns.splice(pick.index, 1)
  else if (pick.kind === 'site') map.sites!.splice(pick.index, 1)
  else if (pick.kind === 'rescue') map.rescueZones!.splice(pick.index, 1)
  else map.hostages!.splice(pick.index, 1)
  if (map.sites?.length === 0) delete map.sites
  if (map.rescueZones?.length === 0) delete map.rescueZones
  if (map.hostages?.length === 0) delete map.hostages
  if (map.flags && Object.keys(map.flags).length === 0) delete map.flags
}

export const rotate = (map: GameMap, pick: Pick): void => {
  if (pick.kind === 'prop') {
    const prop = map.props[pick.index]!
    prop.turns = (prop.turns + 1) % 4
  }
  if (pick.kind === 'spawn') {
    const spawn = map.spawns[pick.index]!
    spawn.yaw = round(((spawn.yaw + Math.PI / 4 + Math.PI) % (2 * Math.PI)) - Math.PI)
  }
}

export const addBlock = (map: GameMap, a: [number, number], b: [number, number], floor: number, top: number, material: Material): Pick => {
  map.blocks.push({ min: [Math.min(a[0], b[0]), floor, Math.min(a[1], b[1])], max: [Math.max(a[0], b[0]), top, Math.max(a[1], b[1])], material })
  return { kind: 'block', index: map.blocks.length - 1 }
}

export const addProp = (map: GameMap, model: PropModel, x: number, z: number, y = 0): Pick => {
  map.props.push({ model, at: [x, y, z], turns: 0 })
  return { kind: 'prop', index: map.props.length - 1 }
}

export const addSpawn = (map: GameMap, team: Team | null, x: number, z: number, y = 0): Pick => {
  map.spawns.push({ at: [x, y, z], yaw: 0, ...(team ? { team } : {}) })
  return { kind: 'spawn', index: map.spawns.length - 1 }
}

export const addSite = (map: GameMap, x: number, z: number, y = 0): Pick => {
  const sites = (map.sites ??= [])
  const id = String.fromCharCode(65 + sites.length)
  sites.push({ id, at: [x, y, z], radius: 4 })
  return { kind: 'site', index: sites.length - 1 }
}

export const addRescueZone = (map: GameMap, x: number, z: number, y = 0): Pick => {
  const zones = (map.rescueZones ??= [])
  zones.push({ id: `R${zones.length + 1}`, at: [x, y, z], radius: 3 })
  return { kind: 'rescue', index: zones.length - 1 }
}

export const addHostage = (map: GameMap, x: number, z: number, y = 0): Pick => {
  const hostages = (map.hostages ??= [])
  hostages.push([x, y, z])
  return { kind: 'hostage', index: hostages.length - 1 }
}

// Each team has one flag: placing it again moves it.
export const addFlag = (map: GameMap, team: Team, x: number, z: number, y = 0): Pick => {
  const flags = (map.flags ??= {})
  flags[team] = [x, y, z]
  return { kind: 'flag', team }
}

const numeric = (label: string, get: () => number, set: (value: number) => void): Field => ({
  label,
  value: get(),
  set: (value) => Number.isFinite(Number(value)) && value.trim() !== '' && set(Number(value)),
})

const coordinates = (at: Vec3): Field[] => (['x', 'y', 'z'] as const).map((axis, i) => numeric(axis, () => at[i]!, (value) => (at[i] = value)))

export const fieldsOf = (map: GameMap, pick: Pick): Field[] => {
  if (pick.kind === 'block') {
    const block = map.blocks[pick.index]!
    return [
      ...(['min x', 'min y', 'min z'] as const).map((label, i) => numeric(label, () => block.min[i]!, (value) => (block.min[i] = value))),
      ...(['max x', 'max y', 'max z'] as const).map((label, i) => numeric(label, () => block.max[i]!, (value) => (block.max[i] = value))),
      { label: 'material', value: block.material, choices: MATERIALS, set: (value) => (block.material = value as Material) },
    ]
  }
  if (pick.kind === 'prop') {
    const prop = map.props[pick.index]!
    return [
      ...coordinates(prop.at),
      numeric('turns', () => prop.turns, (value) => (prop.turns = ((Math.round(value) % 4) + 4) % 4)),
      { label: 'model', value: prop.model, choices: Object.keys(PROPS), set: (value) => (prop.model = value as PropModel) },
    ]
  }
  if (pick.kind === 'spawn') {
    const spawn = map.spawns[pick.index]!
    return [
      ...coordinates(spawn.at),
      numeric('yaw (degrees)', () => round((spawn.yaw * 180) / Math.PI), (value) => (spawn.yaw = round((value * Math.PI) / 180))),
      { label: 'team', value: spawn.team ?? 'none', choices: ['none', ...TEAMS], set: (value) => (value === 'none' ? delete spawn.team : (spawn.team = value as Team)) },
    ]
  }
  if (pick.kind === 'site' || pick.kind === 'rescue') {
    const site = pick.kind === 'site' ? map.sites![pick.index]! : map.rescueZones![pick.index]!
    return [{ label: 'id', value: site.id, set: (value) => value.trim() && (site.id = value.trim().slice(0, 2)) }, ...coordinates(site.at), numeric('radius', () => site.radius, (value) => value > 0 && (site.radius = value))]
  }
  return coordinates(positionOf(map, pick))
}

export const mapFields = (map: GameMap): Field[] => [
  { label: 'name', value: map.name, set: (value) => value.trim() && (map.name = value.trim()) },
  { label: 'sky', value: map.sky, set: (value) => (map.sky = value) },
  { label: 'ground', value: map.ground, set: (value) => (map.ground = value) },
]

export const toggleMode = (map: GameMap, mode: GameMode, on: boolean): void => {
  map.modes = MODES.filter((candidate) => (candidate === mode ? on : map.modes.includes(candidate)))
}
