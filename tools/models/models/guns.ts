import { box, cyl, lathe, type Part } from '../kit.ts'
import { move, rotate } from '../mesh.ts'

// Every weapon points down -Y with the grip at the origin, up is +Z; the right hand is on -X.

const stock = (length: number, color: 'polymer' | 'wood' = 'polymer', drop = 0.07) => box(0, 0.12 + length / 2, -drop, 0.05, length, 0.12, color, [1, 0.85])
const grip = (y = 0.06, color: 'polymer' | 'wood' = 'polymer') => box(0, y, -0.15, 0.04, 0.055, 0.13, color)
const guard = (y = -0.01) => box(0, y, -0.06, 0.012, 0.04, 0.035, 'black')
const magazine = (y: number, height: number, depth = 0.075, color: 'polymer' | 'black' | 'vest' = 'polymer') => box(0, y, -0.02 - height, 0.04, depth, height, color, [1, 0.85])
const body = (y: number, length: number, color: 'gunmetal' | 'polymer' | 'steel' = 'gunmetal', width = 0.062) => box(0, y, -0.03, width, length, 0.1, color)
const barrel = (y: number, length: number, thickness = 0.026, color: 'steel' | 'black' = 'steel') => box(0, y, 0.0, thickness, length, thickness, color)
const rail = (y: number, length: number) => box(0, y, 0.07, 0.028, length, 0.025, 'black')
const optic = (y: number) => [box(0, y, 0.085, 0.034, 0.1, 0.045, 'black'), box(0, y - 0.052, 0.092, 0.024, 0.006, 0.03, 'glass')]
const scope = (y: number, length: number) => [
  box(0, y, 0.085, 0.05, length, 0.05, 'black'),
  box(0, y - length / 2 - 0.004, 0.09, 0.04, 0.008, 0.04, 'glass'),
  box(0, y + length / 2 + 0.004, 0.09, 0.04, 0.008, 0.04, 'glass'),
  box(0, y - 0.05, 0.06, 0.02, 0.03, 0.03, 'black'),
  box(0, y + 0.05, 0.06, 0.02, 0.03, 0.03, 'black'),
]

export const rifleParts = (): Part[] => [
  box(0, 0.25, -0.07, 0.05, 0.22, 0.12, 'polymer', [1, 0.9]),
  box(0, 0.12, -0.03, 0.035, 0.06, 0.06, 'gunmetal'),
  box(0, -0.06, -0.03, 0.062, 0.36, 0.1, 'gunmetal'),
  box(0, -0.36, -0.02, 0.07, 0.26, 0.08, 'polymer'),
  box(0, -0.56, 0.0, 0.026, 0.18, 0.026, 'steel'),
  box(0, -0.63, -0.006, 0.036, 0.05, 0.036, 'black'),
  box(0, -0.06, 0.07, 0.028, 0.32, 0.025, 'black'),
  box(0, -0.46, 0.06, 0.02, 0.03, 0.05, 'black'),
  box(0, 0.06, 0.07, 0.03, 0.04, 0.045, 'black'),
  box(0, -0.12, -0.19, 0.04, 0.075, 0.17, 'polymer', [1, 0.8]),
  box(0, 0.06, -0.15, 0.04, 0.055, 0.13, 'polymer'),
  box(0, -0.01, -0.06, 0.012, 0.04, 0.035, 'black'),
]

export const pistolParts = (): Part[] => [
  box(0, -0.07, 0.0, 0.034, 0.2, 0.045, 'gunmetal'),
  box(0, -0.065, -0.025, 0.032, 0.17, 0.028, 'polymer'),
  move(rotate(box(0, 0, -0.12, 0.032, 0.05, 0.12, 'polymer'), -12, 'X'), 0, 0.03, 0),
  box(0, -0.165, 0.045, 0.01, 0.012, 0.012, 'black'),
  box(0, 0.025, 0.045, 0.02, 0.01, 0.014, 'black'),
  box(0, -0.03, -0.045, 0.01, 0.05, 0.012, 'black'),
]

const quillParts = (): Part[] => [
  ...pistolParts(),
  box(0, 0.075, -0.27, 0.03, 0.045, 0.13, 'black'),
  box(0, -0.185, 0.0, 0.042, 0.04, 0.05, 'black'),
  box(0, -0.07, 0.045, 0.02, 0.15, 0.012, 'black'),
]

const vesperParts = (): Part[] => [
  box(0, -0.08, 0.0, 0.04, 0.24, 0.055, 'steel'),
  box(0, -0.075, -0.03, 0.038, 0.2, 0.03, 'gunmetal'),
  move(rotate(box(0, 0, -0.13, 0.038, 0.06, 0.13, 'wood_dark'), -12, 'X'), 0, 0.035, 0),
  box(0, -0.195, 0.05, 0.012, 0.014, 0.014, 'black'),
  box(0, 0.03, 0.055, 0.024, 0.012, 0.016, 'black'),
  box(0, -0.045, -0.055, 0.01, 0.05, 0.014, 'black'),
]

const waspParts = (): Part[] => [
  stock(0.12, 'polymer', 0.06),
  body(-0.05, 0.28),
  box(0, -0.26, 0.0, 0.034, 0.12, 0.034, 'black'),
  box(0, -0.33, 0.003, 0.044, 0.04, 0.044, 'black'),
  magazine(-0.03, 0.17, 0.06),
  grip(0.07),
  guard(),
  rail(-0.05, 0.22),
]

const gnatParts = (): Part[] => [
  box(0, 0.1, -0.06, 0.05, 0.2, 0.13, 'polymer', [1, 0.9]),
  box(0, -0.06, -0.04, 0.066, 0.42, 0.13, 'polymer'),
  box(0, -0.31, -0.01, 0.03, 0.12, 0.03, 'steel'),
  box(0, -0.38, -0.012, 0.04, 0.04, 0.04, 'black'),
  magazine(0.07, 0.17, 0.06),
  grip(-0.1),
  guard(-0.06),
  ...optic(-0.08),
]

const bulwarkParts = (): Part[] => [
  box(0, 0.2, -0.08, 0.045, 0.28, 0.11, 'wood', [1, 0.8]),
  box(0, 0.0, -0.045, 0.052, 0.22, 0.105, 'gunmetal'),
  box(0, -0.42, 0.005, 0.034, 0.64, 0.034, 'steel'),
  box(0, -0.4, -0.032, 0.032, 0.5, 0.032, 'gunmetal'),
  box(0, -0.32, -0.075, 0.056, 0.16, 0.05, 'wood_dark'),
  box(0, -0.74, 0.005, 0.042, 0.03, 0.044, 'black'),
  box(0, -0.7, 0.04, 0.01, 0.015, 0.02, 'black'),
  grip(0.07, 'wood'),
  guard(0.0),
]

const kestrelParts = (): Part[] => [
  box(0, 0.2, -0.065, 0.035, 0.18, 0.1, 'polymer', [1, 0.9]),
  box(0, 0.11, -0.03, 0.03, 0.05, 0.06, 'gunmetal'),
  body(-0.05, 0.3),
  box(0, -0.3, -0.02, 0.058, 0.18, 0.075, 'polymer'),
  barrel(-0.5, 0.16),
  box(0, -0.57, -0.006, 0.036, 0.04, 0.036, 'black'),
  rail(-0.05, 0.28),
  box(0, -0.42, 0.055, 0.016, 0.025, 0.04, 'black'),
  magazine(-0.1, 0.16, 0.06),
  grip(0.06),
  guard(),
]

const marauderParts = (): Part[] => [
  stock(0.26, 'wood', 0.085),
  box(0, 0.1, -0.03, 0.035, 0.06, 0.06, 'steel'),
  body(-0.05, 0.3, 'steel'),
  box(0, -0.37, -0.025, 0.058, 0.36, 0.075, 'wood_dark'),
  barrel(-0.66, 0.2),
  box(0, -0.78, -0.007, 0.034, 0.05, 0.034, 'black'),
  box(0, -0.74, 0.05, 0.014, 0.02, 0.03, 'black'),
  box(0, 0.05, 0.062, 0.018, 0.03, 0.03, 'black'),
  magazine(-0.08, 0.14, 0.07, 'black'),
  grip(0.06, 'wood'),
  guard(),
]

const longshotParts = (): Part[] => [
  stock(0.3, 'polymer', 0.08),
  box(0, 0.32, -0.16, 0.05, 0.1, 0.1, 'polymer'),
  body(-0.02, 0.36, 'polymer', 0.056),
  box(0, -0.36, -0.015, 0.05, 0.22, 0.07, 'polymer'),
  barrel(-0.62, 0.5, 0.03),
  box(0, -0.88, -0.007, 0.042, 0.06, 0.042, 'black'),
  ...scope(-0.1, 0.26),
  magazine(-0.04, 0.09, 0.07, 'black'),
  grip(0.07),
  guard(),
  box(0.045, -0.12, 0.02, 0.02, 0.04, 0.035, 'steel'),
]

const anvilParts = (): Part[] => [
  stock(0.22, 'polymer', 0.07),
  body(-0.06, 0.4, 'gunmetal', 0.07),
  box(0, -0.4, -0.025, 0.07, 0.3, 0.085, 'polymer'),
  barrel(-0.66, 0.24, 0.03),
  box(0, -0.79, -0.008, 0.044, 0.05, 0.044, 'black'),
  box(0, -0.04, 0.07, 0.03, 0.14, 0.05, 'black'),
  box(0, -0.04, -0.27, 0.09, 0.14, 0.2, 'olive', [1, 0.9]),
  box(0, -0.04, -0.07, 0.05, 0.06, 0.05, 'steel'),
  box(0.06, -0.52, -0.08, 0.012, 0.012, 0.1, 'steel'),
  box(-0.06, -0.52, -0.08, 0.012, 0.012, 0.1, 'steel'),
  grip(0.09),
  guard(0.03),
]

const knifeParts = (): Part[] => [
  box(0, 0.0, -0.05, 0.032, 0.13, 0.05, 'wood_dark'),
  box(0, -0.075, -0.045, 0.05, 0.016, 0.06, 'steel'),
  box(0, -0.2, -0.03, 0.01, 0.24, 0.045, 'steel', [1, 0.35]),
  box(0, -0.15, -0.025, 0.006, 0.16, 0.012, 'black'),
]

const fragParts = (): Part[] => [
  lathe([[0, -0.055], [0.03, -0.045], [0.04, -0.015], [0.04, 0.02], [0.03, 0.045], [0.014, 0.055], [0, 0.058]], 8, 'olive'),
  box(0, 0, 0.05, 0.03, 0.02, 0.025, 'steel'),
  box(0, 0.018, 0.045, 0.01, 0.01, 0.045, 'steel'),
  cyl(0.034, 0, 0.055, 0.006, 0.02, 'steel', 6),
]

const flashParts = (): Part[] => [
  cyl(0, 0, -0.06, 0.032, 0.12, 'steel', 10),
  cyl(0, 0, -0.012, 0.034, 0.03, 'yellow', 10),
  cyl(0, 0, 0.06, 0.028, 0.025, 'black', 10),
  box(0, 0.026, 0.05, 0.01, 0.01, 0.045, 'steel'),
]

const smokeParts = (): Part[] => [
  cyl(0, 0, -0.065, 0.034, 0.13, 'canvas', 10),
  cyl(0, 0, -0.012, 0.036, 0.02, 'red', 10),
  cyl(0, 0, 0.065, 0.026, 0.025, 'black', 10),
  box(0, 0.028, 0.055, 0.01, 0.01, 0.04, 'steel'),
]

export interface Design {
  parts: () => Part[]
  muzzle: readonly [number, number, number]
  // Where the hands hold it in first person, the support hand being absent for one-handed weapons.
  grip: readonly [number, number, number]
  support: readonly [number, number, number] | null
}

const PISTOL_GRIP = [0, 0.03, -0.09] as const
const PISTOL_SUPPORT = [0.035, 0.02, -0.1] as const
const LONG_GRIP = [0, 0.06, -0.12] as const

export const DESIGNS: Record<string, Design> = {
  knife: { parts: knifeParts, muzzle: [0, -0.3, 0], grip: [0, 0.0, -0.03], support: null },
  pistol: { parts: pistolParts, muzzle: [0, -0.175, 0.025], grip: PISTOL_GRIP, support: PISTOL_SUPPORT },
  quill: { parts: quillParts, muzzle: [0, -0.2, 0.025], grip: PISTOL_GRIP, support: PISTOL_SUPPORT },
  vesper: { parts: vesperParts, muzzle: [0, -0.2, 0.03], grip: PISTOL_GRIP, support: PISTOL_SUPPORT },
  wasp: { parts: waspParts, muzzle: [0, -0.35, 0.02], grip: [0, 0.07, -0.12], support: [0, -0.2, -0.06] },
  gnat: { parts: gnatParts, muzzle: [0, -0.4, -0.01], grip: [0, -0.1, -0.12], support: [0, -0.28, -0.04] },
  bulwark: { parts: bulwarkParts, muzzle: [0, -0.75, 0.025], grip: [0, 0.07, -0.12], support: [0, -0.32, -0.1] },
  kestrel: { parts: kestrelParts, muzzle: [0, -0.6, 0.013], grip: LONG_GRIP, support: [0, -0.3, -0.05] },
  rifle: { parts: rifleParts, muzzle: [0, -0.66, 0.013], grip: LONG_GRIP, support: [0, -0.36, -0.06] },
  marauder: { parts: marauderParts, muzzle: [0, -0.8, 0.013], grip: LONG_GRIP, support: [0, -0.4, -0.06] },
  longshot: { parts: longshotParts, muzzle: [0, -0.92, 0.015], grip: LONG_GRIP, support: [0, -0.36, -0.05] },
  anvil: { parts: anvilParts, muzzle: [0, -0.82, 0.015], grip: [0, 0.09, -0.12], support: [0, -0.4, -0.05] },
  frag: { parts: fragParts, muzzle: [0, -0.06, 0], grip: [0, 0, -0.06], support: null },
  flash: { parts: flashParts, muzzle: [0, -0.06, 0], grip: [0, 0, -0.07], support: null },
  smoke: { parts: smokeParts, muzzle: [0, -0.06, 0], grip: [0, 0, -0.07], support: null },
}
