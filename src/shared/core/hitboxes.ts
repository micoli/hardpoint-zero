import { raycast, rayBox, type Box } from '../physics/box'
import { add, scale, type Vec3 } from './vec'

export type Zone = 'head' | 'body' | 'legs'

export interface Target {
  id: string
  pos: Vec3
  crouched: boolean
}

const STANDING: [Zone, number, number, number][] = [
  ['head', 1.46, 1.8, 0.16],
  ['body', 0.86, 1.46, 0.27],
  ['legs', 0, 0.86, 0.22],
]

const CROUCHING: [Zone, number, number, number][] = [
  ['head', 0.9, 1.2, 0.16],
  ['body', 0.48, 0.9, 0.27],
  ['legs', 0, 0.48, 0.24],
]

export const hitboxes = ({ pos, crouched }: Pick<Target, 'pos' | 'crouched'>): { zone: Zone; box: Box }[] =>
  (crouched ? CROUCHING : STANDING).map(([zone, bottom, top, half]) => ({
    zone,
    box: { min: [pos[0] - half, pos[1] + bottom, pos[2] - half], max: [pos[0] + half, pos[1] + top, pos[2] + half] },
  }))

export interface Trace {
  end: Vec3
  normal: Vec3 | null
  victim: { id: string; zone: Zone } | null
}

// The nearest of a wall and a player's hitbox along the ray, skipping the shooter.
export const trace = (origin: Vec3, dir: Vec3, range: number, solids: readonly Box[], targets: readonly Target[], shooter: string): Trace => {
  const wall = raycast(origin, dir, solids, range)
  let distance = wall?.distance ?? range
  let victim: Trace['victim'] = null
  for (const target of targets) {
    if (target.id === shooter) continue
    for (const { zone, box } of hitboxes(target)) {
      const hit = rayBox(origin, dir, box, distance)
      if (!hit) continue
      distance = hit.distance
      victim = { id: target.id, zone }
    }
  }
  return { end: add(origin, scale(dir, distance)), normal: victim ? null : (wall?.normal ?? null), victim }
}
