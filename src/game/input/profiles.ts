export const INPUT_PROFILES = ['mouse', 'trackpad', 'touch'] as const

export type InputProfile = (typeof INPUT_PROFILES)[number]

// A touch screen without a fine pointer has no keyboard or mouse to speak of.
export const detectProfile = (): InputProfile => {
  if (typeof matchMedia === 'undefined') return 'mouse'
  const coarse = matchMedia('(pointer: coarse)').matches
  const fine = matchMedia('(any-pointer: fine)').matches
  return coarse && !fine ? 'touch' : 'mouse'
}
