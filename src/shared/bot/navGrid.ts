import { PLAYER_RADIUS, STAND_HEIGHT } from '../core/movement'
import type { Vec3 } from '../core/vec'
import { solidsOf, type GameMap } from '../map/map'
import { overlaps, type Box } from '../physics/box'

export const CELL = 0.5
// Wider than a player, so that a path never hugs a wall closer than the body can follow.
const CLEARANCE = PLAYER_RADIUS + 0.1
const CLIMB = 0.42
const SEARCH_RADIUS = 8
const DROP = 2.6

export interface NavNode {
  id: number
  pos: Vec3
  links: number[]
  // Reachable from the spawns and able to get back to them: where bots go and start their paths.
  core: boolean
}

export interface NavGrid {
  nodes: NavNode[]
  // Nodes of each cell, by column then row.
  cells: Map<number, number[]>
  origin: [number, number]
  columns: number
  rows: number
}

// Ledges low enough to step onto do not count as obstacles, as for a moving player.
const standable = (x: number, y: number, z: number, solids: readonly Box[]) => {
  const body: Box = { min: [x - CLEARANCE, y + CLIMB, z - CLEARANCE], max: [x + CLEARANCE, y + STAND_HEIGHT, z + CLEARANCE] }
  return !solids.some((solid) => overlaps(body, solid))
}

const build = (map: GameMap): NavGrid => {
  const solids = solidsOf(map)
  const minX = Math.min(...map.blocks.map((block) => block.min[0]))
  const minZ = Math.min(...map.blocks.map((block) => block.min[2]))
  const maxX = Math.max(...map.blocks.map((block) => block.max[0]))
  const maxZ = Math.max(...map.blocks.map((block) => block.max[2]))
  const columns = Math.ceil((maxX - minX) / CELL)
  const rows = Math.ceil((maxZ - minZ) / CELL)
  const nodes: NavNode[] = []
  const cells = new Map<number, number[]>()

  for (let column = 0; column < columns; column++) {
    for (let row = 0; row < rows; row++) {
      const x = minX + (column + 0.5) * CELL
      const z = minZ + (row + 0.5) * CELL
      const floors = new Set<number>()
      for (const solid of solids) {
        if (x < solid.min[0] || x > solid.max[0] || z < solid.min[2] || z > solid.max[2]) continue
        floors.add(solid.max[1])
      }
      const ids = [...floors].filter((y) => standable(x, y, z, solids)).map((y) => {
        const id = nodes.length
        nodes.push({ id, pos: [x, y, z], links: [], core: false })
        return id
      })
      if (ids.length) cells.set(column * rows + row, ids)
    }
  }

  const at = (column: number, row: number) => (column < 0 || row < 0 || column >= columns || row >= rows ? [] : (cells.get(column * rows + row) ?? []))
  const reach = (from: NavNode, column: number, row: number) =>
    at(column, row).find((id) => {
      const rise = nodes[id]!.pos[1] - from.pos[1]
      return rise <= CLIMB && rise >= -DROP
    })

  cells.forEach((ids, key) => {
    const column = Math.floor(key / rows)
    const row = key % rows
    ids.forEach((id) => {
      const node = nodes[id]!
      for (let dc = -1; dc <= 1; dc++) {
        for (let dr = -1; dr <= 1; dr++) {
          if (dc === 0 && dr === 0) continue
          const target = reach(node, column + dc, row + dr)
          if (target === undefined) continue
          // A diagonal only where both sides are open, so that no path cuts a corner.
          if (dc !== 0 && dr !== 0 && (reach(node, column + dc, row) === undefined || reach(node, column, row + dr) === undefined)) continue
          node.links.push(target)
        }
      }
    })
  })

  const grid: NavGrid = { nodes, cells, origin: [minX, minZ], columns, rows }
  markCore(grid, map)
  return grid
}

const spread = (start: number[], next: (id: number) => number[]) => {
  const seen = new Set(start)
  const stack = [...start]
  while (stack.length) for (const link of next(stack.pop()!)) if (!seen.has(link)) seen.add(link) && stack.push(link)
  return seen
}

const markCore = (grid: NavGrid, map: GameMap) => {
  const starts = map.spawns.map(({ at }) => nearestNode(grid, at)?.id).filter((id) => id !== undefined)
  const incoming = grid.nodes.map((): number[] => [])
  grid.nodes.forEach((node) => node.links.forEach((link) => incoming[link]!.push(node.id)))
  const onward = spread(starts, (id) => grid.nodes[id]!.links)
  const back = spread(starts, (id) => incoming[id]!)
  grid.nodes.forEach((node) => (node.core = onward.has(node.id) && back.has(node.id)))
}

const grids = new WeakMap<GameMap, NavGrid>()

// Where a standing player can be, and where they can walk, climb a step or drop to from there.
export const navGridOf = (map: GameMap): NavGrid => {
  const cached = grids.get(map)
  if (cached) return cached
  const grid = build(map)
  grids.set(map, grid)
  return grid
}

// The node under a position, or the closest around it when the position is off the grid; with `core`, only core nodes.
export const nearestNode = (grid: NavGrid, pos: Vec3, core = false): NavNode | null => {
  const column = Math.floor((pos[0] - grid.origin[0]) / CELL)
  const row = Math.floor((pos[2] - grid.origin[1]) / CELL)
  let best: NavNode | null = null
  let bestScore = Infinity
  for (let radius = 0; radius <= SEARCH_RADIUS && !best; radius++) {
    for (let dc = -radius; dc <= radius; dc++) {
      for (let dr = -radius; dr <= radius; dr++) {
        if (Math.max(Math.abs(dc), Math.abs(dr)) !== radius) continue
        if (column + dc < 0 || column + dc >= grid.columns || row + dr < 0 || row + dr >= grid.rows) continue
        for (const id of grid.cells.get((column + dc) * grid.rows + row + dr) ?? []) {
          const node = grid.nodes[id]!
          if (core && !node.core) continue
          const below = pos[1] - node.pos[1]
          // A floor below is where the body stands or falls to; one far above is another storey.
          const score = Math.hypot(node.pos[0] - pos[0], node.pos[2] - pos[2]) + (below < -0.5 ? 10 : Math.abs(below) * 0.5)
          if (score < bestScore) {
            best = node
            bestScore = score
          }
        }
      }
    }
  }
  return best
}

class Heap {
  private readonly items: [number, number][] = []

  get size(): number {
    return this.items.length
  }

  push(id: number, priority: number): void {
    const items = this.items
    items.push([id, priority])
    let i = items.length - 1
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (items[parent]![1] <= items[i]![1]) break
      ;[items[parent], items[i]] = [items[i]!, items[parent]!]
      i = parent
    }
  }

  pop(): number {
    const items = this.items
    const top = items[0]![0]
    const last = items.pop()!
    if (!items.length) return top
    items[0] = last
    let i = 0
    for (;;) {
      const left = i * 2 + 1
      const right = left + 1
      let smallest = i
      if (left < items.length && items[left]![1] < items[smallest]![1]) smallest = left
      if (right < items.length && items[right]![1] < items[smallest]![1]) smallest = right
      if (smallest === i) break
      ;[items[smallest], items[i]] = [items[i]!, items[smallest]!]
      i = smallest
    }
    return top
  }
}

const cost = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * 2, a[2] - b[2])

// Shortest walk between two nodes, both included, or null when there is none.
export const findPath = (grid: NavGrid, from: number, to: number): Vec3[] | null => {
  const goal = grid.nodes[to]!.pos
  const spent = new Map<number, number>([[from, 0]])
  const previous = new Map<number, number>()
  const open = new Heap()
  open.push(from, cost(grid.nodes[from]!.pos, goal))
  const closed = new Set<number>()
  while (open.size) {
    const id = open.pop()
    if (id === to) {
      const path: Vec3[] = []
      for (let step: number | undefined = id; step !== undefined; step = previous.get(step)) path.push(grid.nodes[step]!.pos)
      return path.reverse()
    }
    if (closed.has(id)) continue
    closed.add(id)
    const node = grid.nodes[id]!
    for (const link of node.links) {
      if (closed.has(link)) continue
      const total = spent.get(id)! + cost(node.pos, grid.nodes[link]!.pos)
      if (total >= (spent.get(link) ?? Infinity)) continue
      spent.set(link, total)
      previous.set(link, id)
      open.push(link, total + cost(grid.nodes[link]!.pos, goal))
    }
  }
  return null
}
