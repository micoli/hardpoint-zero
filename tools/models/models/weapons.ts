import { box, inNode, type Part } from '../kit.ts'
import type { Model, ModelNode } from '../glb.ts'
import { move, rotate } from '../mesh.ts'
import { DESIGNS } from './guns.ts'

// The grip and support nodes tell the game where the hands go; a weapon without a support node is held with one hand.
export const worldWeapon = (id: string): Model => {
  const design = DESIGNS[id]!
  const hands: ModelNode[] = [{ name: 'grip', pivot: design.grip }, ...(design.support ? [{ name: 'support', pivot: design.support }] : [])]
  return { parts: design.parts(), nodes: [{ name: 'muzzle', pivot: [...design.muzzle] }, ...hands] }
}

const glove = (x: number, y: number, z: number) => box(x, y, z, 0.075, 0.1, 0.085, 'black')
const sleeve = (part: Part, degreesX: number, degreesZ: number, [x, y, z]: readonly number[]) =>
  move(rotate(rotate(part, degreesX, 'X'), degreesZ, 'Z'), x!, y!, z!)

// Seen from the eye: the right hand holds the grip, right of and below the line of sight (right is -X).
export const firstPerson = (id: string): Model => {
  const design = DESIGNS[id]!
  const [gx, gy, gz] = design.grip
  const forearm = () => box(0, 0, -0.04, 0.085, 0.3, 0.085, 'team')
  const arms = [glove(gx, gy, gz - 0.03), sleeve(forearm(), 25, -12, [gx - 0.05, gy + 0.2, gz - 0.1])]
  if (design.support) {
    const [sx, sy, sz] = design.support
    arms.push(glove(sx, sy, sz - 0.04), sleeve(forearm(), 20, 35, [sx + 0.12, sy + 0.2, sz - 0.12]))
  }
  return {
    parts: inNode('weapon', [...design.parts(), ...arms]),
    nodes: [
      { name: 'weapon', pivot: [0, 0, 0] },
      { name: 'muzzle', pivot: [...design.muzzle], parent: 'weapon' },
    ],
  }
}
