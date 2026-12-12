import type { WeaponId } from '../../shared/core/weapons'

export const BUY_CATEGORIES = ['secondary', 'smg', 'shotgun', 'rifle', 'sniper', 'machineGun', 'grenade'] as const

export type BuyCategory = (typeof BUY_CATEGORIES)[number]

export const CATALOG: Record<BuyCategory, WeaponId[]> = {
  secondary: ['quill', 'vesper'],
  smg: ['wasp', 'gnat'],
  shotgun: ['bulwark'],
  rifle: ['kestrel', 'rifle', 'marauder'],
  sniper: ['longshot'],
  machineGun: ['anvil'],
  grenade: ['frag', 'flash', 'smoke'],
}
