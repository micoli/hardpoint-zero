export type Vec3 = readonly [number, number, number]

// A part belongs to the named node of its model, or to the root without one.
export interface Part {
  vertices: Vec3[]
  faces: number[][]
  color: number
  node?: string
}

const MERGE_DISTANCE = 0.0005

const ring = (sides: number, radius: number, [x, y, z]: Vec3): Vec3[] =>
  Array.from({ length: sides }, (_, i) => {
    const angle = (2 * Math.PI * i) / sides
    return [x + radius * Math.cos(angle), y + radius * Math.sin(angle), z]
  })

const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i)

// `at` is the centre of the base; taper scales the top face.
export const box = (size: Vec3, at: Vec3, color: number, taper: readonly [number, number] = [1, 1]): Part => {
  const [sx, sy, sz] = size
  const [x, y, z] = at
  const rectangle = (fx: number, fy: number, height: number): Vec3[] => [
    [x - (sx * fx) / 2, y - (sy * fy) / 2, height],
    [x + (sx * fx) / 2, y - (sy * fy) / 2, height],
    [x + (sx * fx) / 2, y + (sy * fy) / 2, height],
    [x - (sx * fx) / 2, y + (sy * fy) / 2, height],
  ]
  return {
    vertices: [...rectangle(1, 1, z), ...rectangle(taper[0], taper[1], z + sz)],
    faces: [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]],
    color,
  }
}

export const prism = (sides: number, radius: number, height: number, at: Vec3, color: number, radiusTop = radius): Part => {
  const [x, y, z] = at
  const sideFaces = range(0, sides).map((i) => [i, (i + 1) % sides, sides + ((i + 1) % sides), sides + i])
  return {
    vertices: [...ring(sides, radius, at), ...ring(sides, radiusTop, [x, y, z + height])],
    faces: [...sideFaces, range(0, sides).reverse(), range(sides, 2 * sides)],
    color,
  }
}

// Revolves a bottom-to-top (radius, z) profile around Z; a zero radius becomes a pole.
export const lathe = (profile: readonly (readonly [number, number])[], segments: number, at: Vec3, color: number): Part => {
  const [x, y, z] = at
  const vertices: Vec3[] = []
  const rings = profile.map(([radius, height]) => {
    const first = vertices.length
    vertices.push(...(radius <= 1e-6 ? [[x, y, z + height] as const] : ring(segments, radius, [x, y, z + height])))
    return range(first, vertices.length)
  })
  const next = (i: number) => (i + 1) % segments
  const faces = rings.slice(1).flatMap((b, k) => {
    const a = rings[k]!
    if (a.length === 1 && b.length === 1) return []
    if (a.length === 1) return range(0, segments).map((i) => [a[0]!, b[next(i)]!, b[i]!])
    if (b.length === 1) return range(0, segments).map((i) => [a[i]!, a[next(i)]!, b[0]!])
    return range(0, segments).map((i) => [a[i]!, a[next(i)]!, b[next(i)]!, b[i]!])
  })
  const [bottom, top] = [rings[0]!, rings[rings.length - 1]!]
  if (bottom.length > 1) faces.push([...bottom].reverse())
  if (top.length > 1) faces.push(top)
  return { vertices, faces, color }
}

const mapVertices = (part: Part, map: (vertex: Vec3) => Vec3): Part => ({ ...part, vertices: part.vertices.map(map) })

export const move = (part: Part, dx: number, dy: number, dz: number): Part =>
  mapVertices(part, ([x, y, z]) => [x + dx, y + dy, z + dz])

export const rotate = (part: Part, degrees: number, axis: 'X' | 'Y' | 'Z'): Part => {
  const [c, s] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)]
  if (axis === 'X') return mapVertices(part, ([x, y, z]) => [x, y * c - z * s, y * s + z * c])
  if (axis === 'Y') return mapVertices(part, ([x, y, z]) => [x * c + z * s, y, -x * s + z * c])
  return mapVertices(part, ([x, y, z]) => [x * c - y * s, x * s + y * c, z])
}

// Merges coincident vertices inside one part, then drops collapsed and duplicated faces.
export const weld = (part: Part): Part => {
  const vertices: Vec3[] = []
  const remap = part.vertices.map((vertex) => {
    const found = vertices.findIndex((kept) => Math.hypot(kept[0] - vertex[0], kept[1] - vertex[1], kept[2] - vertex[2]) <= MERGE_DISTANCE)
    if (found >= 0) return found
    vertices.push(vertex)
    return vertices.length - 1
  })
  const seen = new Set<string>()
  const faces = part.faces.flatMap((face) => {
    const welded = face.map((i) => remap[i]!).filter((index, i, all) => index !== all[(i + 1) % all.length])
    const key = [...welded].sort((a, b) => a - b).join()
    if (welded.length < 3 || seen.has(key)) return []
    seen.add(key)
    return [welded]
  })
  return { ...part, vertices, faces }
}

export const triangleCount = (parts: readonly Part[]) =>
  parts.reduce((total, part) => total + part.faces.reduce((sum, face) => sum + face.length - 2, 0), 0)
