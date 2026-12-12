import { PROPS } from '../../../src/shared/map/props.ts'
import { box, cyl, lathe, type Part } from '../kit.ts'

const size = (model: keyof typeof PROPS) => {
  const [w, h, d] = PROPS[model].size
  return { w, h, d }
}

const crateOf = (w: number, h: number, d: number): Part[] => {
  const frame = 0.08
  const edges = [-1, 1].flatMap((sx) =>
    [-1, 1].flatMap((sy) => [
      box((sx * (w - frame)) / 2, (sy * (d - frame)) / 2, 0, frame, frame, h, 'wood_dark'),
      box(0, (sy * (d - frame)) / 2, sx > 0 ? h - frame : 0, w, frame, frame, 'wood_dark'),
      box((sx * (w - frame)) / 2, 0, sy > 0 ? h - frame : 0, frame, d, frame, 'wood_dark'),
    ]),
  )
  const brace = [-1, 1].map((sy) => box(0, (sy * (d - 0.01)) / 2, h / 2 - 0.04, w - 0.1, 0.02, 0.08, 'wood_dark'))
  return [box(0, 0, 0.005, w - 0.02, d - 0.02, h - 0.01, 'wood'), ...edges, ...brace]
}

export const crate = () => {
  const { w, h, d } = size('crate')
  return crateOf(w, h, d)
}

export const crateSmall = () => {
  const { w, h, d } = size('crate-small')
  return crateOf(w, h, d)
}

export const barrel = () => {
  const { w, h } = size('barrel')
  const r = w / 2
  return [
    lathe([[0, 0], [r * 0.94, 0], [r, 0.06], [r * 0.97, h / 2], [r, h - 0.06], [r * 0.94, h], [0, h]], 14, 'red'),
    ...[0.22, h - 0.22].map((z) => cyl(0, 0, z, r * 1.01, 0.04, 'rust', 14)),
    cyl(r * 0.45, 0, h, 0.05, 0.02, 'steel', 8),
  ]
}

export const pallet = () => {
  const { w, h, d } = size('pallet')
  return [
    ...[-1, 0, 1].map((i) => box(0, (i * (d - 0.1)) / 2, 0, w, 0.1, h - 0.03, 'wood_dark')),
    ...[-2, -1, 0, 1, 2].map((i) => box((i * (w - 0.12)) / 4, 0, h - 0.03, 0.12, d, 0.03, 'wood_light')),
  ]
}

export const sandbags = () => {
  const { w, h, d } = size('sandbags')
  const rows = 4
  const bag = (x: number, z: number, length: number) => box(x, 0, z, length, d * 0.95, h / rows, 'canvas', [0.94, 0.8])
  return Array.from({ length: rows }, (_, row) => {
    const shift = row % 2 === 0 ? 0 : 0.25
    const count = row % 2 === 0 ? 4 : 3
    const length = w / 4
    return Array.from({ length: count }, (_, i) => bag(-w / 2 + length / 2 + shift + i * length, (row * h) / rows, length * 0.96))
  }).flat()
}

export const lamp = () => {
  const { h } = size('lamp')
  return [
    box(0, 0, 0, 0.3, 0.3, 0.06, 'gunmetal'),
    cyl(0, 0, 0.06, 0.05, h - 0.3, 'gunmetal', 8),
    box(0, 0, h - 0.24, 0.28, 0.28, 0.2, 'gunmetal', [0.7, 0.7]),
    box(0, 0, h - 0.3, 0.24, 0.24, 0.06, 'glow'),
  ]
}
