import { box as boxPart, lathe as lathePart, prism, type Part, type Vec3 } from './mesh.ts'
import { Palette } from './palette.ts'

// Metres, Z up, front on -Y (so a figure's right hand is on -X); each model stands on z = 0.
export const palette = new Palette([
  ['team', '#ffffff', 0, 0.85], ['wood', '#a8743f', 0, 0.85], ['wood_dark', '#6b4426', 0, 0.85], ['wood_light', '#c8995c', 0, 0.85],
  ['steel', '#a7afb8', 0.15, 0.45], ['gunmetal', '#4a4f58', 0.15, 0.5], ['polymer', '#34373e', 0, 0.6], ['black', '#141416', 0, 0.5],
  ['skin', '#d9a37c', 0, 0.8], ['olive', '#4f5a3a', 0, 0.9], ['khaki', '#9c8c64', 0, 0.9], ['vest', '#2f3530', 0, 0.85],
  ['boot', '#2a2520', 0, 0.8], ['red', '#a3372e', 0.1, 0.6], ['rust', '#8a4a2a', 0.2, 0.7], ['sand', '#c2aa7a', 0, 0.95],
  ['canvas', '#8f8462', 0, 0.95], ['glow', '#ffe7a8', 0, 0.4, 3], ['glass', '#c6e2ef', 0, 0.2], ['yellow', '#d6a21e', 0.1, 0.6],
])

export type Color = Parameters<typeof palette.index>[0]
export type Profile = readonly (readonly [number, number])[]

export const box = (x: number, y: number, z: number, sx: number, sy: number, sz: number, color: Color, taper?: readonly [number, number]) =>
  boxPart([sx, sy, sz], [x, y, z], palette.index(color), taper)

export const cyl = (x: number, y: number, z: number, r: number, h: number, color: Color, sides = 10, top?: number) =>
  prism(sides, r, h, [x, y, z], palette.index(color), top)

export const lathe = (profile: Profile, segments: number, color: Color, z = 0) => lathePart(profile, segments, [0, 0, z], palette.index(color))

export const inNode = (node: string, parts: readonly Part[]): Part[] => parts.map((part) => ({ ...part, node }))

export const TEAM = palette.index('team')

export type { Part, Vec3 }
