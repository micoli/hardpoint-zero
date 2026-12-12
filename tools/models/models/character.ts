import type { Clip, Model, ModelNode, Track } from '../glb.ts'
import { box, cyl, inNode } from '../kit.ts'
import { multiply, qx, qy } from '../quat.ts'

// Rigid segments on a node hierarchy: the hips carry the torso, head and arms; each leg is a thigh and a shin.
const HIP = 0.92
const KNEE = 0.47
const SHOULDER = 1.42
const NECK = 1.48
const ARM_X = 0.25
const LEG_X = 0.1

// Rest pose holds a weapon to the shoulder; the game adds the aiming pitch on top.
export const ARM_REST = { right: multiply(qy(-8), qx(-84)), left: multiply(qy(28), qx(-78)) }

const nodes: ModelNode[] = [
  { name: 'hips', pivot: [0, 0, HIP] },
  { name: 'head', pivot: [0, 0, NECK], parent: 'hips' },
  { name: 'arm_r', pivot: [-ARM_X, 0, SHOULDER], parent: 'hips', rotation: ARM_REST.right },
  { name: 'hand_r', pivot: [-ARM_X, 0, 0.8], parent: 'arm_r' },
  { name: 'arm_l', pivot: [ARM_X, 0, SHOULDER], parent: 'hips', rotation: ARM_REST.left },
  { name: 'thigh_r', pivot: [-LEG_X, 0, HIP], parent: 'hips' },
  { name: 'shin_r', pivot: [-LEG_X, 0, KNEE], parent: 'thigh_r' },
  { name: 'thigh_l', pivot: [LEG_X, 0, HIP], parent: 'hips' },
  { name: 'shin_l', pivot: [LEG_X, 0, KNEE], parent: 'thigh_l' },
]

const arm = (x: number) => [
  box(x, 0, 1.12, 0.12, 0.12, 0.34, 'team'),
  box(x, 0, 1.36, 0.15, 0.15, 0.1, 'vest'),
  box(x, 0, 0.86, 0.105, 0.105, 0.27, 'team'),
  box(x, 0, 0.77, 0.1, 0.115, 0.09, 'black'),
]

const leg = (x: number) => ({
  thigh: [box(x, 0, KNEE + 0.02, 0.17, 0.19, HIP - KNEE + 0.02, 'olive'), box(x + Math.sign(x) * 0.07, 0, 0.62, 0.04, 0.14, 0.14, 'khaki')],
  shin: [box(x, 0, 0.09, 0.15, 0.17, KNEE - 0.07, 'olive'), box(x, -0.09, 0.4, 0.13, 0.04, 0.1, 'black'), box(x, -0.04, 0, 0.16, 0.27, 0.11, 'boot')],
})

const parts = () => {
  const right = leg(-LEG_X)
  const left = leg(LEG_X)
  return [
    ...inNode('hips', [
      box(0, 0, 0.84, 0.34, 0.2, 0.16, 'olive'),
      box(0, 0, 0.98, 0.4, 0.23, 0.46, 'team'),
      box(0, 0, 1.03, 0.43, 0.28, 0.34, 'vest', [0.98, 0.95]),
      box(0, -0.14, 1.06, 0.3, 0.03, 0.14, 'khaki'),
      box(0, 0.14, 1.12, 0.26, 0.05, 0.22, 'khaki'),
      box(0, 0, 0.96, 0.42, 0.25, 0.05, 'black'),
      box(0, 0, 1.43, 0.2, 0.2, 0.05, 'team'),
    ]),
    ...inNode('head', [
      cyl(0, 0, NECK - 0.01, 0.06, 0.07, 'skin', 8),
      box(0, -0.005, 1.53, 0.21, 0.23, 0.24, 'skin'),
      box(0, -0.117, 1.61, 0.19, 0.012, 0.055, 'black'),
      box(0, 0.005, 1.66, 0.26, 0.28, 0.12, 'olive', [0.9, 0.88]),
      box(0, -0.12, 1.66, 0.24, 0.05, 0.02, 'olive'),
      box(0, -0.03, 1.5, 0.215, 0.18, 0.04, 'black'),
    ]),
    ...inNode('arm_r', arm(-ARM_X)),
    ...inNode('arm_l', arm(ARM_X)),
    ...inNode('thigh_r', right.thigh),
    ...inNode('shin_r', right.shin),
    ...inNode('thigh_l', left.thigh),
    ...inNode('shin_l', left.shin),
  ]
}

const rotations = (node: string, times: number[], degrees: number[]): Track => ({ node, path: 'rotation', times, values: degrees.map((d) => qx(d)) })

const lift = (node: string, times: number[], heights: number[]): Track => ({ node, path: 'translation', times, values: heights.map((z) => [0, 0, z]) })

// One stride: right leg forward first, then left.
const stride = (name: string, period: number, swing: number, bend: number, base: { thigh: number; shin: number; drop: number }): Clip => {
  const times = [0, period / 4, period / 2, (3 * period) / 4, period]
  const thigh = (phase: number) => times.map((_, i) => base.thigh - swing * Math.cos(((i / 4 + phase) * 2 * Math.PI)))
  const shin = (phase: number) => times.map((_, i) => base.shin + bend * Math.max(0, Math.sin((i / 4 + phase) * 2 * Math.PI)))
  return {
    name,
    tracks: [
      rotations('thigh_r', times, thigh(0)),
      rotations('thigh_l', times, thigh(0.5)),
      rotations('shin_r', times, shin(0)),
      rotations('shin_l', times, shin(0.5)),
      lift('hips', times, times.map((_, i) => -base.drop + (i % 2 === 0 ? 0 : -0.04))),
    ],
  }
}

const STAND = { thigh: 0, shin: 0, drop: 0 }
const CROUCH = { thigh: -70, shin: 107, drop: 0.39 }

const pose = (name: string, base: typeof STAND): Clip => ({
  name,
  tracks: [
    rotations('thigh_r', [0, 1], [base.thigh, base.thigh]),
    rotations('thigh_l', [0, 1], [base.thigh + 6, base.thigh + 6]),
    rotations('shin_r', [0, 1], [base.shin, base.shin]),
    rotations('shin_l', [0, 1], [base.shin - 6, base.shin - 6]),
    lift('hips', [0, 1], [-base.drop, -base.drop]),
  ],
})

const death: Clip = {
  name: 'death',
  tracks: [
    rotations('hips', [0, 0.25, 0.6], [0, 30, 86]),
    lift('hips', [0, 0.25, 0.6], [0, -0.3, -0.76]),
    rotations('thigh_r', [0, 0.6], [0, -40]),
    rotations('thigh_l', [0, 0.6], [0, -10]),
    rotations('shin_r', [0, 0.6], [0, 50]),
    rotations('shin_l', [0, 0.6], [0, 20]),
  ],
}

export const character = (): Model => ({
  parts: parts(),
  nodes,
  clips: [
    pose('idle', STAND),
    stride('run', 0.62, 34, 55, STAND),
    stride('walk', 0.9, 20, 30, STAND),
    pose('crouch', CROUCH),
    stride('crouch-walk', 0.9, 14, 12, CROUCH),
    death,
  ],
})
