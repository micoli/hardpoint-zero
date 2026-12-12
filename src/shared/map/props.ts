// Decor models and the box each one blocks, in metres: width (x), height (y), depth (z) before any turn.
// Kept free of imports: the model generator reads it too.
export const PROPS = {
  crate: { size: [1.2, 1.2, 1.2], solid: true },
  'crate-small': { size: [0.8, 0.8, 0.8], solid: true },
  barrel: { size: [0.7, 1.0, 0.7], solid: true },
  pallet: { size: [1.2, 0.15, 1.0], solid: true },
  sandbags: { size: [2.0, 0.8, 0.6], solid: true },
  lamp: { size: [0.3, 3.2, 0.3], solid: true },
} as const

export type PropModel = keyof typeof PROPS
