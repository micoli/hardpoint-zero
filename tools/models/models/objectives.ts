import { box, cyl, type Part } from '../kit.ts'

export const bomb = (): Part[] => [
  box(0, 0, 0, 0.5, 0.3, 0.2, 'olive'),
  box(0, 0, 0.2, 0.42, 0.24, 0.04, 'gunmetal'),
  box(-0.12, -0.151, 0.06, 0.16, 0.02, 0.1, 'black'),
  box(0.1, -0.151, 0.1, 0.1, 0.02, 0.05, 'glow'),
  ...[-1, 1].map((side) => box(side * 0.2, 0, 0, 0.04, 0.32, 0.2, 'gunmetal')),
  cyl(0.15, 0.05, 0.24, 0.025, 0.2, 'steel', 8),
]

// A pole with a banner in the team colour, standing on z = 0.
export const flag = (): Part[] => [
  cyl(0, 0, 0, 0.05, 2.3, 'steel', 8),
  cyl(0, 0, 2.3, 0.07, 0.06, 'yellow', 8),
  box(0.32, 0, 1.55, 0.6, 0.02, 0.62, 'team'),
  box(0.32, 0, 1.52, 0.6, 0.03, 0.06, 'black'),
]
