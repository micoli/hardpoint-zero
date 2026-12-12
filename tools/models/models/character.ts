import type { Clip, Model, ModelNode, Track } from '../glb.ts'
import { box, cyl, inNode } from '../kit.ts'
import { multiply, qx, qy, qz } from '../quat.ts'

// Rigid segments on a node hierarchy: the hips carry the legs and the spine; the spine carries the head and arms.
// Each leg is thigh, shin and foot; each arm is upper arm and forearm.
const HIP = 0.92
const KNEE = 0.47
const ANKLE = 0.08
const WAIST = 0.98
const SHOULDER = 1.42
const ELBOW = 1.12
const NECK = 1.48
const ARM_X = 0.25
const LEG_X = 0.1

// Rest pose holds a weapon to the shoulder; the game adds the aiming pitch on top.
export const ARM_REST = { right: multiply(qy(-8), qx(-76)), left: multiply(qy(28), qx(-66)) }
const ELBOW_REST = { right: qx(-18), left: qx(-22) }

const nodes: ModelNode[] = [
  { name: 'hips', pivot: [0, 0, HIP] },
  { name: 'spine', pivot: [0, 0, WAIST], parent: 'hips' },
  { name: 'head', pivot: [0, 0, NECK], parent: 'spine' },
  { name: 'arm_r', pivot: [-ARM_X, 0, SHOULDER], parent: 'spine', rotation: ARM_REST.right },
  { name: 'forearm_r', pivot: [-ARM_X, 0, ELBOW], parent: 'arm_r', rotation: ELBOW_REST.right },
  { name: 'hand_r', pivot: [-ARM_X, 0, 0.8], parent: 'forearm_r' },
  { name: 'arm_l', pivot: [ARM_X, 0, SHOULDER], parent: 'spine', rotation: ARM_REST.left },
  { name: 'forearm_l', pivot: [ARM_X, 0, ELBOW], parent: 'arm_l', rotation: ELBOW_REST.left },
  { name: 'thigh_r', pivot: [-LEG_X, 0, HIP], parent: 'hips' },
  { name: 'shin_r', pivot: [-LEG_X, 0, KNEE], parent: 'thigh_r' },
  { name: 'foot_r', pivot: [-LEG_X, 0, ANKLE], parent: 'shin_r' },
  { name: 'thigh_l', pivot: [LEG_X, 0, HIP], parent: 'hips' },
  { name: 'shin_l', pivot: [LEG_X, 0, KNEE], parent: 'thigh_l' },
  { name: 'foot_l', pivot: [LEG_X, 0, ANKLE], parent: 'shin_l' },
]

const upperArm = (x: number) => [
  box(x, 0, ELBOW - 0.02, 0.105, 0.105, 0.36, 'team', [1.3, 1.25]),
  box(x, 0, 1.33, 0.17, 0.17, 0.1, 'vest', [1, 1]),
]

const foreArm = (x: number) => [
  box(x, 0, 0.86, 0.085, 0.085, 0.28, 'team', [1.4, 1.35]),
  box(x, 0, 0.77, 0.09, 0.105, 0.1, 'black', [0.95, 0.95]),
]

const leg = (x: number) => ({
  thigh: [
    box(x, 0, KNEE - 0.02, 0.15, 0.17, HIP - KNEE + 0.04, 'olive', [1.3, 1.2]),
    box(x + Math.sign(x) * 0.075, 0, 0.62, 0.04, 0.14, 0.14, 'khaki'),
  ],
  shin: [
    box(x, 0.01, ANKLE, 0.115, 0.13, KNEE - ANKLE + 0.02, 'olive', [1.35, 1.25]),
    box(x, 0.06, 0.2, 0.12, 0.07, 0.17, 'olive', [0.9, 0.7]),
    box(x, -0.085, 0.4, 0.13, 0.04, 0.1, 'black'),
  ],
  foot: [box(x, -0.05, 0, 0.15, 0.27, 0.1, 'boot', [0.95, 0.85]), box(x, 0.07, 0, 0.13, 0.08, 0.13, 'boot', [0.95, 0.9])],
})

const parts = () => {
  const right = leg(-LEG_X)
  const left = leg(LEG_X)
  return [
    ...inNode('hips', [box(0, 0, 0.84, 0.35, 0.2, 0.15, 'olive', [1.04, 1]), box(0, 0, 0.96, 0.4, 0.24, 0.05, 'black')]),
    ...inNode('spine', [
      box(0, 0, 1.0, 0.36, 0.22, 0.2, 'team', [1.1, 1]),
      box(0, 0, 1.18, 0.42, 0.25, 0.26, 'team', [1.1, 1]),
      box(0, 0, 1.03, 0.4, 0.27, 0.32, 'vest', [1.1, 1]),
      box(0, -0.14, 1.06, 0.3, 0.03, 0.14, 'khaki'),
      box(0, 0.14, 1.12, 0.26, 0.05, 0.22, 'khaki'),
      box(0, 0, 1.43, 0.2, 0.2, 0.05, 'team'),
    ]),
    ...inNode('head', [
      cyl(0, 0, NECK - 0.01, 0.06, 0.07, 'skin', 8),
      box(0, -0.005, 1.53, 0.21, 0.23, 0.24, 'skin', [0.92, 0.95]),
      box(0, -0.117, 1.61, 0.19, 0.012, 0.055, 'black'),
      box(0, 0.005, 1.66, 0.26, 0.28, 0.12, 'olive', [0.9, 0.88]),
      box(0, -0.12, 1.66, 0.24, 0.05, 0.02, 'olive'),
      box(0, -0.03, 1.5, 0.215, 0.18, 0.04, 'black'),
    ]),
    ...inNode('arm_r', upperArm(-ARM_X)),
    ...inNode('forearm_r', foreArm(-ARM_X)),
    ...inNode('arm_l', upperArm(ARM_X)),
    ...inNode('forearm_l', foreArm(ARM_X)),
    ...inNode('thigh_r', right.thigh),
    ...inNode('shin_r', right.shin),
    ...inNode('foot_r', right.foot),
    ...inNode('thigh_l', left.thigh),
    ...inNode('shin_l', left.shin),
    ...inNode('foot_l', left.foot),
  ]
}

const rotations = (node: string, times: number[], values: Track['values']): Track => ({ node, path: 'rotation', times, values })

const pitch = (node: string, times: number[], degrees: number[]): Track => rotations(node, times, degrees.map((d) => qx(d)))

const offsets = (node: string, times: number[], values: [number, number, number][]): Track => ({ node, path: 'translation', times, values })

// Tactical stance: the body is turned so the left shoulder leads, while arms and head keep aiming straight ahead.
const BLADE = { hips: -14, spine: -26 }

const KEYS = 16
const keys = (period: number) => Array.from({ length: KEYS + 1 }, (_, i) => (i / KEYS) * period)
const angle = (i: number) => (i / KEYS) * 2 * Math.PI

const bump = (theta: number, centre: number, width: number) => {
  const wrapped = Math.atan2(Math.sin(theta - centre), Math.cos(theta - centre))
  return Math.exp(-((wrapped / width) ** 2))
}

interface Stance {
  thigh: number
  shin: number
  drop: number
  lean: number
}

const STAND: Stance = { thigh: 0, shin: 0, drop: 0.025, lean: 0 }
const CROUCH: Stance = { thigh: -70, shin: 107, drop: 0.39, lean: 14 }

interface Gait {
  period: number
  swing: number
  bend: number
  bob: number
  sway: number
  yaw: number
  lean: number
}

// One stride, right leg forward at the start. The knee folds while the leg swings forward, the foot rolls heel to toe,
// the pelvis turns against the shoulders and shifts over the standing leg.
const stride = (name: string, gait: Gait, base: Stance): Clip => {
  const times = keys(gait.period)
  const thetas = times.map((_, i) => angle(i))
  const leg = (phase: number) => {
    const thigh = thetas.map((t) => base.thigh - gait.swing * Math.cos(t + phase))
    const shin = thetas.map((t) => base.shin + 6 + gait.bend * Math.max(0, -Math.sin(t + phase - 0.35)))
    const foot = thetas.map((t, i) => -0.9 * (thigh[i]! + shin[i]!) + 20 * bump(t + phase, 0.95 * Math.PI, 0.35) - 10 * bump(t + phase, 1.92 * Math.PI, 0.3))
    return { thigh, shin, foot }
  }
  const right = leg(0)
  const left = leg(Math.PI)
  const roll = thetas.map((t) => -3 * Math.sin(t))
  return {
    name,
    tracks: [
      pitch('thigh_r', times, right.thigh),
      pitch('thigh_l', times, left.thigh),
      pitch('shin_r', times, right.shin),
      pitch('shin_l', times, left.shin),
      pitch('foot_r', times, right.foot),
      pitch('foot_l', times, left.foot),
      offsets(
        'hips',
        times,
        thetas.map((t) => [-gait.sway * Math.sin(t), 0, -base.drop - gait.bob * Math.cos(t) ** 2]),
      ),
      rotations(
        'hips',
        times,
        thetas.map((t, i) => multiply(qy(BLADE.hips + gait.yaw * Math.cos(t)), qz(roll[i]!))),
      ),
      rotations(
        'spine',
        times,
        thetas.map((t, i) => multiply(qy(BLADE.spine - gait.yaw * 1.5 * Math.cos(t)), multiply(qz(-roll[i]! * 0.6), qx(gait.lean + base.lean)))),
      ),
    ],
  }
}

// Standing still: weight resting on the right leg, soft knees, slow breathing.
const pose = (name: string, base: Stance, breath: number): Clip => {
  const times = [0, 1.6, 3.2]
  const breathe = [0, breath, 0]
  const relax = base === STAND ? 1 : 0.4
  return {
    name,
    tracks: [
      pitch('thigh_r', times, [base.thigh + 9, base.thigh + 9, base.thigh + 9]),
      pitch('thigh_l', times, [base.thigh - 12, base.thigh - 12, base.thigh - 12]),
      pitch('shin_r', times, [base.shin + 12, base.shin + 12, base.shin + 12]),
      pitch('shin_l', times, [base.shin + 14, base.shin + 14, base.shin + 14]),
      pitch('foot_r', times, [-0.9 * (base.thigh + base.shin + 21), -0.9 * (base.thigh + base.shin + 21), -0.9 * (base.thigh + base.shin + 21)]),
      pitch('foot_l', times, [-0.9 * (base.thigh + base.shin + 2), -0.9 * (base.thigh + base.shin + 2), -0.9 * (base.thigh + base.shin + 2)]),
      offsets('hips', times, [
        [-0.012 * relax, 0, -base.drop],
        [-0.012 * relax, 0, -base.drop - 0.006],
        [-0.012 * relax, 0, -base.drop],
      ]),
      rotations('hips', times, Array.from({ length: 3 }, () => multiply(qy(BLADE.hips), qz(-2 * relax)))),
      rotations(
        'spine',
        times,
        breathe.map((b) => multiply(qy(BLADE.spine), multiply(qz(1.5 * relax), qx(base.lean + 4 * relax + b)))),
      ),
    ],
  }
}

const death: Clip = {
  name: 'death',
  tracks: [
    rotations('hips', [0, 0.25, 0.6], [qx(0), qx(30), qx(86)]),
    offsets('hips', [0, 0.25, 0.6], [[0, 0, 0], [0, 0, -0.3], [0, 0, -0.76]]),
    pitch('spine', [0, 0.25, 0.6], [0, 18, 12]),
    pitch('head', [0, 0.25, 0.6], [0, -25, -35]),
    pitch('thigh_r', [0, 0.6], [0, -40]),
    pitch('thigh_l', [0, 0.6], [0, -10]),
    pitch('shin_r', [0, 0.6], [0, 50]),
    pitch('shin_l', [0, 0.6], [0, 20]),
    pitch('foot_r', [0, 0.6], [0, 20]),
    pitch('foot_l', [0, 0.6], [0, 15]),
  ],
}

export const character = (): Model => ({
  parts: parts(),
  nodes,
  clips: [
    pose('idle', STAND, 1.5),
    stride('run', { period: 0.62, swing: 38, bend: 85, bob: 0.06, sway: 0.02, yaw: 4, lean: 9 }, STAND),
    stride('walk', { period: 0.9, swing: 24, bend: 48, bob: 0.035, sway: 0.025, yaw: 3, lean: 2 }, STAND),
    pose('crouch', CROUCH, 1),
    stride('crouch-walk', { period: 0.9, swing: 16, bend: 22, bob: 0.02, sway: 0.015, yaw: 3, lean: 0 }, CROUCH),
    death,
  ],
})
