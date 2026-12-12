import type { Vec3 } from '../core/vec'

export interface Box {
  min: Vec3
  max: Vec3
}

export const overlaps = (a: Box, b: Box) =>
  a.min[0] < b.max[0] && a.max[0] > b.min[0] && a.min[1] < b.max[1] && a.max[1] > b.min[1] && a.min[2] < b.max[2] && a.max[2] > b.min[2]

export const contains = (box: Box, point: Vec3) =>
  point[0] >= box.min[0] && point[0] <= box.max[0] && point[1] >= box.min[1] && point[1] <= box.max[1] && point[2] >= box.min[2] && point[2] <= box.max[2]

export interface RayHit {
  distance: number
  normal: Vec3
}

// Slab test; a ray starting inside the box does not hit it.
export const rayBox = (origin: Vec3, dir: Vec3, box: Box, maxDistance: number): RayHit | null => {
  let near = 0
  let far = maxDistance
  let normal: Vec3 = [0, 0, 0]
  for (let axis = 0; axis < 3; axis++) {
    const d = dir[axis]
    const o = origin[axis]
    if (Math.abs(d) < 1e-9) {
      if (o < box.min[axis] || o > box.max[axis]) return null
      continue
    }
    let t1 = (box.min[axis] - o) / d
    let t2 = (box.max[axis] - o) / d
    let sign = -1
    if (t1 > t2) {
      ;[t1, t2] = [t2, t1]
      sign = 1
    }
    if (t1 > near) {
      near = t1
      normal = [0, 0, 0]
      normal[axis] = sign
    }
    far = Math.min(far, t2)
    if (near > far) return null
  }
  if (near <= 0) return null
  return { distance: near, normal }
}

export const raycast = (origin: Vec3, dir: Vec3, boxes: readonly Box[], maxDistance: number): RayHit | null => {
  let best: RayHit | null = null
  for (const box of boxes) {
    const hit = rayBox(origin, dir, box, best?.distance ?? maxDistance)
    if (hit) best = hit
  }
  return best
}
