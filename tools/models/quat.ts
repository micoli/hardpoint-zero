import type { Quat } from './glb.ts'

const axisAngle = (axis: [number, number, number], degrees: number): Quat => {
  const half = (degrees * Math.PI) / 360
  const s = Math.sin(half)
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(half)]
}

export const multiply = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
]

// Around the axes of glTF space: a negative X turn swings a hanging limb forward.
export const qx = (degrees: number) => axisAngle([1, 0, 0], degrees)
export const qy = (degrees: number) => axisAngle([0, 1, 0], degrees)
export const qz = (degrees: number) => axisAngle([0, 0, 1], degrees)
