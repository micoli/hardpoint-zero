import { box, inNode, type Part } from '../kit.ts'
import type { Model } from '../glb.ts'
import { move, rotate } from '../mesh.ts'

// Weapons point down -Y with the grip at the origin; the muzzle node marks the flash.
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

export const MUZZLES = { rifle: [0, -0.66, 0.013], pistol: [0, -0.175, 0.025] } as const

export const worldWeapon = (kind: 'rifle' | 'pistol'): Model => ({
  parts: kind === 'rifle' ? rifleParts() : pistolParts(),
  nodes: [{ name: 'muzzle', pivot: [...MUZZLES[kind]] }],
})

const glove = (x: number, y: number, z: number) => box(x, y, z, 0.075, 0.1, 0.085, 'black')
const sleeve = (part: Part, degreesX: number, degreesZ: number, [x, y, z]: readonly number[]) =>
  move(rotate(rotate(part, degreesX, 'X'), degreesZ, 'Z'), x!, y!, z!)

// Seen from the eye: the right hand holds the grip, right of and below the line of sight (right is -X).
export const firstPerson = (kind: 'rifle' | 'pistol'): Model => {
  const weapon = kind === 'rifle' ? rifleParts() : pistolParts()
  const grip = kind === 'rifle' ? [0, 0.06, -0.12] : [0, 0.03, -0.09]
  const support = kind === 'rifle' ? [0, -0.36, -0.06] : [0.035, 0.02, -0.1]
  const forearm = () => box(0, 0, -0.04, 0.085, 0.3, 0.085, 'team')
  const arms = [
    glove(grip[0]!, grip[1]!, grip[2]! - 0.03),
    sleeve(forearm(), 25, -12, [grip[0]! - 0.05, grip[1]! + 0.2, grip[2]! - 0.1]),
    glove(support[0]!, support[1]!, support[2]! - 0.04),
    sleeve(forearm(), 20, 35, [support[0]! + 0.12, support[1]! + 0.2, support[2]! - 0.12]),
  ]
  return {
    parts: inNode('weapon', [...weapon, ...arms]),
    nodes: [
      { name: 'weapon', pivot: [0, 0, 0] },
      { name: 'muzzle', pivot: [...MUZZLES[kind]], parent: 'weapon' },
    ],
  }
}
