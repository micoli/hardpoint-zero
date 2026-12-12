import { findPath, navGridOf, nearestNode } from '../bot/navGrid'
import { bodyBox, STAND_HEIGHT } from '../core/movement'
import { TEAMS, type Team } from '../core/teams'
import { distance, type Vec3 } from '../core/vec'
import { overlaps } from '../physics/box'
import { solidsOf, type GameMap, type GameMode } from './map'

export interface Finding {
  level: 'error' | 'warning'
  message: string
}

// A team's spawns may sit further from an objective than the other's by this share at most.
const BALANCE_TOLERANCE = 0.15

interface Spot {
  label: string
  at: Vec3
}

const objectivesOf = (map: GameMap, mode: GameMode): Spot[] => {
  if (mode === 'bomb') return (map.sites ?? []).map(({ id, at }) => ({ label: `site ${id}`, at }))
  if (mode === 'hostage') return [...(map.hostages ?? []).map((at, index) => ({ label: `hostage ${index + 1}`, at })), ...(map.rescueZones ?? []).map(({ at }, index) => ({ label: `rescue zone ${index + 1}`, at }))]
  if (mode === 'flag') return TEAMS.flatMap((team) => (map.flags?.[team] ? [{ label: `${team} flag`, at: map.flags[team]! }] : []))
  return []
}

const blocked = (map: GameMap, at: Vec3) => {
  const body = bodyBox([at[0], at[1] + 0.01, at[2]], STAND_HEIGHT)
  return solidsOf(map).some((solid) => overlaps(body, solid))
}

const spawnsOf = (map: GameMap, team: Team) => map.spawns.filter((spawn) => spawn.team === team)

// What the map editor checks on save: errors block it, warnings do not.
export const validateMap = (map: GameMap): Finding[] => {
  const findings: Finding[] = []
  const error = (message: string) => findings.push({ level: 'error', message })
  const warn = (message: string) => findings.push({ level: 'warning', message })

  if (map.modes.length === 0) error('no mode declared')
  map.spawns.forEach(({ at }, index) => blocked(map, at) && error(`spawn ${index + 1} is inside a block`))
  const grid = navGridOf(map)
  const reaches = (from: Vec3, to: Vec3) => {
    const a = nearestNode(grid, from, true)
    const b = nearestNode(grid, to, true)
    return a !== null && b !== null && findPath(grid, a.id, b.id) !== null
  }

  map.modes.forEach((mode) => {
    if (mode === 'deathmatch') {
      if (map.spawns.length < 10) error('deathmatch needs 10 spawns')
      return
    }
    TEAMS.forEach((team) => spawnsOf(map, team).length < 5 && error(`${mode} needs 5 ${team} spawns`))
    const objectives = objectivesOf(map, mode)
    const [needed, what] = mode === 'bomb' ? [2, 'sites'] : mode === 'hostage' ? [2, 'hostages and 1 rescue zone'] : [2, 'flags']
    const enough = mode === 'hostage' ? (map.hostages?.length ?? 0) >= 2 && (map.rescueZones?.length ?? 0) >= 1 : objectives.length >= needed
    if (!enough) error(`${mode} needs ${needed} ${what}`)
    objectives.forEach(({ label, at }) => {
      if (blocked(map, at)) error(`${label} is inside a block`)
      map.spawns.filter((spawn) => spawn.team).forEach((spawn, index) => !reaches(spawn.at, at) && error(`${label} is unreachable from spawn ${index + 1}`))
    })
    if (mode !== 'bomb') return
    objectives.forEach(({ label, at }) => {
      const [vanguard, syndicate] = TEAMS.map((team) => {
        const spawns = spawnsOf(map, team)
        return spawns.reduce((sum, spawn) => sum + distance(spawn.at, at), 0) / Math.max(1, spawns.length)
      })
      if (Math.abs(vanguard! - syndicate!) / Math.max(vanguard!, syndicate!) > BALANCE_TOLERANCE) warn(`${label} is not equally far from both teams`)
    })
  })
  return findings
}
