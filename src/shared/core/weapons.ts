import { pressed, type Cmd } from './cmd'
import { randomPair } from './random'

export const WEAPON_IDS = [
  'knife',
  'pistol',
  'quill',
  'vesper',
  'wasp',
  'gnat',
  'bulwark',
  'kestrel',
  'rifle',
  'marauder',
  'longshot',
  'anvil',
  'frag',
  'flash',
  'smoke',
] as const

export type WeaponId = (typeof WEAPON_IDS)[number]

export const GRENADE_IDS = ['frag', 'flash', 'smoke'] as const

export type GrenadeId = (typeof GRENADE_IDS)[number]

// Where each kind of weapon is carried: one primary, one secondary, the knife, and one of each grenade.
export const SLOT = { primary: 0, secondary: 1, melee: 2, frag: 3, flash: 4, smoke: 5 } as const

export const SLOT_COUNT = 6

export interface WeaponSpec {
  id: WeaponId
  name: string
  slot: number
  damage: number
  // Pellets fired at once, each dealing `damage`.
  pellets: number
  interval: number
  automatic: boolean
  // Zero for the knife and the grenades' single charge.
  magazine: number
  reserve: number
  reloadSeconds: number
  drawSeconds: number
  // Spread half-angles in radians: standing still, then added when moving at full speed or airborne.
  spread: { base: number; moving: number; air: number }
  // Pitch and yaw kick in radians for each shot of a burst; the last one repeats.
  recoil: readonly (readonly [number, number])[]
  mobility: number
  range: number
  // Share of the damage lost at full range.
  falloff: number
  headMultiplier: number
  price: number
  // Money earned by a kill with it.
  reward: number
  // Field of view in radians when scoped, and the extra spread of firing without the scope.
  scope: { fov: number; unscopedSpread: number } | null
}

const deg = (degrees: number) => (degrees * Math.PI) / 180

// A recoil pattern that climbs, then wanders sideways.
const pattern = (shots: number, climb: number, sway: number): [number, number][] =>
  Array.from({ length: shots }, (_, i) => [deg(climb * (1 - Math.exp(-i * 0.4))), deg(sway * Math.sin(i * 1.3) * Math.min(1, i / 4))])

const spreadOf3 = (base: number, moving: number, air: number) => ({ base: deg(base), moving: deg(moving), air: deg(air) })

const gun = (spec: Partial<WeaponSpec> & Pick<WeaponSpec, 'id' | 'name' | 'slot' | 'damage' | 'interval' | 'magazine' | 'reserve' | 'range' | 'price' | 'reward'>): WeaponSpec => ({
  pellets: 1,
  automatic: true,
  reloadSeconds: 2.3,
  drawSeconds: 0.5,
  spread: spreadOf3(0.3, 3, 6),
  recoil: [[0, 0]],
  mobility: 1,
  falloff: 0.15,
  headMultiplier: 4,
  scope: null,
  ...spec,
})

const grenade = (id: GrenadeId, name: string, slot: number, price: number): WeaponSpec =>
  gun({ id, name, slot, damage: 0, interval: 1, magazine: 1, reserve: 0, range: 0, price, reward: 300, automatic: false, drawSeconds: 0.5, mobility: 0.95, falloff: 0, headMultiplier: 1 })

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  knife: gun({
    id: 'knife', name: 'Tern Blade', slot: SLOT.melee, damage: 35, interval: 0.5, magazine: 0, reserve: 0, range: 2.1, price: 0, reward: 1500,
    drawSeconds: 0.4, falloff: 0, headMultiplier: 1, spread: spreadOf3(0, 0, 0),
  }),
  pistol: gun({
    id: 'pistol', name: 'Sable P9', slot: SLOT.secondary, damage: 26, interval: 0.16, automatic: false, magazine: 12, reserve: 48, reloadSeconds: 1.9,
    drawSeconds: 0.35, spread: spreadOf3(0.4, 2, 5), range: 80, falloff: 0.35, price: 0, reward: 300,
    recoil: [[0, 0.0], [0.9, 0.1], [1.6, -0.2], [2.2, 0.3]].map(([pitch, yaw]) => [deg(pitch!), deg(yaw!)] as const),
  }),
  quill: gun({
    id: 'quill', name: 'Quill Auto', slot: SLOT.secondary, damage: 18, interval: 0.055, magazine: 20, reserve: 80, reloadSeconds: 2.1, drawSeconds: 0.35,
    spread: spreadOf3(0.6, 3, 6), recoil: pattern(14, 5, 0.8), range: 60, falloff: 0.5, price: 300, reward: 300,
  }),
  vesper: gun({
    id: 'vesper', name: 'Vesper 45', slot: SLOT.secondary, damage: 38, interval: 0.28, automatic: false, magazine: 8, reserve: 32, reloadSeconds: 2.2, drawSeconds: 0.4,
    spread: spreadOf3(0.3, 2, 5), recoil: pattern(3, 2.6, 0.3), range: 80, falloff: 0.3, price: 400, reward: 300,
  }),
  wasp: gun({
    id: 'wasp', name: 'Wasp SMG', slot: SLOT.primary, damage: 22, interval: 0.065, magazine: 30, reserve: 120, reloadSeconds: 2.2, drawSeconds: 0.45,
    spread: spreadOf3(0.6, 2.5, 6), recoil: pattern(16, 3.2, 0.6), range: 70, falloff: 0.45, price: 1200, reward: 600,
  }),
  gnat: gun({
    id: 'gnat', name: 'Gnat PDW', slot: SLOT.primary, damage: 25, interval: 0.075, magazine: 40, reserve: 120, reloadSeconds: 2.6, drawSeconds: 0.5,
    spread: spreadOf3(0.5, 3, 6), recoil: pattern(20, 3.8, 0.7), mobility: 0.98, range: 80, falloff: 0.4, price: 1500, reward: 600,
  }),
  bulwark: gun({
    id: 'bulwark', name: 'Bulwark 12', slot: SLOT.primary, damage: 11, pellets: 9, interval: 0.85, automatic: false, magazine: 8, reserve: 32, reloadSeconds: 2.8, drawSeconds: 0.6,
    spread: spreadOf3(3.2, 1, 2), recoil: [[deg(3.5), 0]], mobility: 0.9, range: 40, falloff: 0.85, headMultiplier: 2, price: 1800, reward: 900,
  }),
  kestrel: gun({
    id: 'kestrel', name: 'Kestrel Carbine', slot: SLOT.primary, damage: 27, interval: 0.085, magazine: 30, reserve: 90, reloadSeconds: 2.2, drawSeconds: 0.5,
    spread: spreadOf3(0.3, 3, 6), recoil: pattern(16, 3.4, 0.7), mobility: 0.96, range: 100, price: 2000, reward: 300,
  }),
  rifle: gun({
    id: 'rifle', name: 'Halberd AR', slot: SLOT.primary, damage: 32, interval: 0.1, magazine: 30, reserve: 90, reloadSeconds: 2.4, drawSeconds: 0.6,
    spread: spreadOf3(0.25, 3.5, 7), mobility: 0.88, range: 120, price: 2700, reward: 300,
    recoil: [
      [0, 0], [0.4, 0], [0.9, 0.1], [1.5, 0.2], [2.1, 0.1], [2.7, -0.2], [3.2, -0.5], [3.6, -0.9], [3.9, -0.6], [4.1, 0],
      [4.2, 0.6], [4.3, 1.1], [4.3, 1.4], [4.4, 1.0], [4.4, 0.4], [4.5, -0.3], [4.5, -0.9], [4.5, -1.3],
    ].map(([pitch, yaw]) => [deg(pitch!), deg(yaw!)] as const),
  }),
  marauder: gun({
    id: 'marauder', name: 'Marauder BR', slot: SLOT.primary, damage: 48, interval: 0.26, automatic: false, magazine: 20, reserve: 60, reloadSeconds: 2.7, drawSeconds: 0.6,
    spread: spreadOf3(0.15, 3.5, 7), recoil: pattern(4, 3.8, 0.3), mobility: 0.9, range: 140, falloff: 0.1, price: 3100, reward: 300,
  }),
  longshot: gun({
    id: 'longshot', name: 'Longshot SR', slot: SLOT.primary, damage: 105, interval: 1.35, automatic: false, magazine: 10, reserve: 30, reloadSeconds: 3.4, drawSeconds: 0.9,
    spread: spreadOf3(0.08, 6, 10), recoil: [[deg(5), 0]], mobility: 0.8, range: 200, falloff: 0, price: 4750, reward: 100,
    scope: { fov: deg(24), unscopedSpread: deg(3.5) },
  }),
  anvil: gun({
    id: 'anvil', name: 'Anvil LMG', slot: SLOT.primary, damage: 30, interval: 0.08, magazine: 100, reserve: 200, reloadSeconds: 5.2, drawSeconds: 0.9,
    spread: spreadOf3(0.5, 4, 8), recoil: pattern(24, 5, 1.2), mobility: 0.72, range: 110, price: 5200, reward: 300,
  }),
  frag: grenade('frag', 'Breaker Grenade', SLOT.frag, 300),
  flash: grenade('flash', 'Dazzle Grenade', SLOT.flash, 200),
  smoke: grenade('smoke', 'Veil Grenade', SLOT.smoke, 300),
}

export const HEAD_MULTIPLIER = 4
export const LEG_MULTIPLIER = 0.75
const BURST_RESET = 0.35
const SCOPE_MOBILITY = 0.6

export const isGrenade = (id: WeaponId): id is GrenadeId => (GRENADE_IDS as readonly string[]).includes(id)

export interface Arms {
  // Index of the weapon in hand in `loadout`.
  slot: number
  // One entry per slot, empty where nothing is carried.
  loadout: (WeaponId | null)[]
  ammo: number[]
  reserve: number[]
  cooldown: number
  reload: number
  draw: number
  burst: number
  idle: number
  triggerHeld: boolean
  scoped: boolean
  // Shots fired since spawning; with the player's seed, it draws the spread of the next one.
  shots: number
}

export type Loadout = (WeaponId | null)[]

export const FREE_LOADOUT: Loadout = ['rifle', 'pistol', 'knife', null, null, null]
export const POOR_LOADOUT: Loadout = [null, 'pistol', 'knife', null, null, null]

// The slot to hold first: the primary weapon, else the secondary, else the knife.
export const bestSlot = (loadout: Loadout): number => [SLOT.primary, SLOT.secondary, SLOT.melee].find((slot) => loadout[slot]) ?? SLOT.melee

export const freshArms = (loadout: Loadout = FREE_LOADOUT): Arms => ({
  slot: bestSlot(loadout),
  loadout: [...loadout],
  ammo: loadout.map((id) => (id ? WEAPONS[id].magazine : 0)),
  reserve: loadout.map((id) => (id ? WEAPONS[id].reserve : 0)),
  cooldown: 0,
  reload: 0,
  draw: 0,
  burst: 0,
  idle: 0,
  triggerHeld: false,
  scoped: false,
  shots: 0,
})

export const weaponOf = (arms: Arms): WeaponSpec => WEAPONS[arms.loadout[arms.slot] ?? 'knife']

export const ownedSlots = (arms: Pick<Arms, 'loadout'>): boolean[] => arms.loadout.map((id) => id !== null)

// Puts a weapon in its slot with full ammunition and takes it in hand.
export const give = (previous: Arms, id: WeaponId): Arms => {
  const arms: Arms = { ...previous, loadout: [...previous.loadout], ammo: [...previous.ammo], reserve: [...previous.reserve] }
  const slot = WEAPONS[id].slot
  arms.loadout[slot] = id
  arms.ammo[slot] = WEAPONS[id].magazine
  arms.reserve[slot] = WEAPONS[id].reserve
  arms.slot = slot
  arms.reload = 0
  arms.burst = 0
  arms.scoped = false
  arms.draw = WEAPONS[id].drawSeconds
  return arms
}

// The gun to fight with: the first of the primary and the secondary that still has rounds, else the knife.
export const usableSlot = (arms: Arms): number =>
  [SLOT.primary, SLOT.secondary].find((slot) => arms.loadout[slot] && arms.ammo[slot]! + arms.reserve[slot]! > 0) ?? SLOT.melee

export interface Shot {
  weapon: WeaponId
  yaw: number
  pitch: number
}

export interface Throw {
  weapon: GrenadeId
  yaw: number
  pitch: number
}

export interface Stance {
  // Share of running speed, from 0 to 1.
  speed: number
  airborne: boolean
  crouched: boolean
  scoped?: boolean
}

export const spreadOf = (weapon: WeaponSpec, stance: Stance) => {
  const { base, moving, air } = weapon.spread
  const blind = weapon.scope && !stance.scoped ? weapon.scope.unscopedSpread : 0
  const spread = base + blind + moving * Math.min(1, stance.speed) + (stance.airborne ? air : 0)
  return stance.crouched ? spread * 0.7 : spread
}

export const mobilityOf = (arms: Arms): number => weaponOf(arms).mobility * (arms.scoped ? SCOPE_MOBILITY : 1)

const reloadable = (arms: Arms) => arms.ammo[arms.slot]! < weaponOf(arms).magazine && arms.reserve[arms.slot]! > 0

const finishReload = (arms: Arms) => {
  const weapon = weaponOf(arms)
  const taken = Math.min(weapon.magazine - arms.ammo[arms.slot]!, arms.reserve[arms.slot]!)
  arms.ammo[arms.slot]! += taken
  arms.reserve[arms.slot]! -= taken
}

export const stepArms = (previous: Arms, cmd: Cmd, stance: Stance, seed: number, dt: number): { arms: Arms; shots: Shot[]; throws: Throw[] } => {
  const arms: Arms = { ...previous, loadout: [...previous.loadout], ammo: [...previous.ammo], reserve: [...previous.reserve] }
  const shots: Shot[] = []
  const throws: Throw[] = []
  arms.cooldown = Math.max(0, arms.cooldown - dt)
  arms.draw = Math.max(0, arms.draw - dt)

  if (cmd.slot >= 0 && cmd.slot < arms.loadout.length && arms.loadout[cmd.slot] && cmd.slot !== arms.slot) {
    arms.slot = cmd.slot
    arms.reload = 0
    arms.burst = 0
    arms.draw = weaponOf(arms).drawSeconds
  }

  if (arms.reload > 0) {
    arms.reload = Math.max(0, arms.reload - dt)
    if (arms.reload === 0) finishReload(arms)
  }

  const weapon = weaponOf(arms)
  const fire = pressed(cmd, 'fire')
  if (pressed(cmd, 'reload') && arms.reload === 0 && reloadable(arms)) arms.reload = weapon.reloadSeconds
  arms.scoped = pressed(cmd, 'scope') && weapon.scope !== null && arms.reload === 0 && arms.draw === 0

  const ready = arms.cooldown === 0 && arms.draw === 0 && arms.reload === 0
  const trigger = fire && (weapon.automatic || !arms.triggerHeld)
  const loaded = weapon.magazine === 0 || arms.ammo[arms.slot]! > 0
  if (trigger && ready && loaded && weapon.slot >= SLOT.frag) {
    throws.push({ weapon: weapon.id as GrenadeId, yaw: cmd.yaw, pitch: cmd.pitch })
    arms.loadout[arms.slot] = null
    arms.ammo[arms.slot] = 0
    arms.slot = bestSlot(arms.loadout)
    arms.draw = weaponOf(arms).drawSeconds
  } else if (trigger && ready && loaded) {
    const kick = weapon.recoil[Math.min(arms.burst, weapon.recoil.length - 1)]!
    const spread = spreadOf(weapon, { ...stance, scoped: arms.scoped })
    for (let pellet = 0; pellet < weapon.pellets; pellet++) {
      const [r1, r2] = randomPair(seed + arms.shots * 7919 + pellet * 104729)
      const angle = r1 * Math.PI * 2
      const radius = Math.sqrt(r2) * spread
      shots.push({
        weapon: weapon.id,
        pitch: cmd.pitch + kick[0] + Math.sin(angle) * radius,
        yaw: cmd.yaw + kick[1] + Math.cos(angle) * radius,
      })
    }
    if (weapon.magazine > 0) arms.ammo[arms.slot]! -= 1
    arms.cooldown = weapon.interval
    arms.burst += 1
    arms.idle = 0
    arms.shots += 1
  } else if (!fire) {
    arms.idle += dt
    if (arms.idle >= BURST_RESET) arms.burst = 0
  }
  if (fire && arms.ammo[arms.slot] === 0 && weapon.magazine > 0 && arms.reload === 0 && reloadable(arms) && ready) arms.reload = weapon.reloadSeconds
  arms.triggerHeld = fire
  return { arms, shots, throws }
}
