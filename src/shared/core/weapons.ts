import { pressed, type Cmd } from './cmd'
import { randomPair } from './random'

export const WEAPON_IDS = ['rifle', 'pistol'] as const

export type WeaponId = (typeof WEAPON_IDS)[number]

export interface WeaponSpec {
  id: WeaponId
  name: string
  damage: number
  interval: number
  automatic: boolean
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
}

const deg = (degrees: number) => (degrees * Math.PI) / 180

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  rifle: {
    id: 'rifle',
    name: 'Halberd AR',
    damage: 32,
    interval: 0.1,
    automatic: true,
    magazine: 30,
    reserve: 90,
    reloadSeconds: 2.4,
    drawSeconds: 0.6,
    spread: { base: deg(0.25), moving: deg(3.5), air: deg(7) },
    recoil: [
      [0, 0], [0.4, 0], [0.9, 0.1], [1.5, 0.2], [2.1, 0.1], [2.7, -0.2], [3.2, -0.5], [3.6, -0.9], [3.9, -0.6], [4.1, 0],
      [4.2, 0.6], [4.3, 1.1], [4.3, 1.4], [4.4, 1.0], [4.4, 0.4], [4.5, -0.3], [4.5, -0.9], [4.5, -1.3],
    ].map(([pitch, yaw]) => [deg(pitch!), deg(yaw!)] as const),
    mobility: 0.88,
    range: 120,
  },
  pistol: {
    id: 'pistol',
    name: 'Sable P9',
    damage: 26,
    interval: 0.16,
    automatic: false,
    magazine: 12,
    reserve: 48,
    reloadSeconds: 1.9,
    drawSeconds: 0.35,
    spread: { base: deg(0.4), moving: deg(2), air: deg(5) },
    recoil: [[0, 0], [0.9, 0.1], [1.6, -0.2], [2.2, 0.3]].map(([pitch, yaw]) => [deg(pitch!), deg(yaw!)] as const),
    mobility: 1,
    range: 80,
  },
}

export const HEAD_MULTIPLIER = 4
export const LEG_MULTIPLIER = 0.75
const BURST_RESET = 0.35

export interface Arms {
  slot: number
  loadout: WeaponId[]
  ammo: number[]
  reserve: number[]
  cooldown: number
  reload: number
  draw: number
  burst: number
  idle: number
  triggerHeld: boolean
  // Shots fired since spawning; with the player's seed, it draws the spread of the next one.
  shots: number
}

export const freshArms = (loadout: WeaponId[] = ['rifle', 'pistol']): Arms => ({
  slot: 0,
  loadout,
  ammo: loadout.map((id) => WEAPONS[id].magazine),
  reserve: loadout.map((id) => WEAPONS[id].reserve),
  cooldown: 0,
  reload: 0,
  draw: 0,
  burst: 0,
  idle: 0,
  triggerHeld: false,
  shots: 0,
})

export const weaponOf = (arms: Arms): WeaponSpec => WEAPONS[arms.loadout[arms.slot] ?? 'pistol']

export interface Shot {
  weapon: WeaponId
  yaw: number
  pitch: number
}

export interface Stance {
  // Share of running speed, from 0 to 1.
  speed: number
  airborne: boolean
  crouched: boolean
}

export const spreadOf = (weapon: WeaponSpec, stance: Stance) => {
  const { base, moving, air } = weapon.spread
  const spread = base + moving * Math.min(1, stance.speed) + (stance.airborne ? air : 0)
  return stance.crouched ? spread * 0.7 : spread
}

const reloadable = (arms: Arms) => arms.ammo[arms.slot]! < weaponOf(arms).magazine && arms.reserve[arms.slot]! > 0

const finishReload = (arms: Arms) => {
  const weapon = weaponOf(arms)
  const taken = Math.min(weapon.magazine - arms.ammo[arms.slot]!, arms.reserve[arms.slot]!)
  arms.ammo[arms.slot]! += taken
  arms.reserve[arms.slot]! -= taken
}

export const stepArms = (previous: Arms, cmd: Cmd, stance: Stance, seed: number, dt: number): { arms: Arms; shots: Shot[] } => {
  const arms: Arms = { ...previous, ammo: [...previous.ammo], reserve: [...previous.reserve] }
  const shots: Shot[] = []
  arms.cooldown = Math.max(0, arms.cooldown - dt)
  arms.draw = Math.max(0, arms.draw - dt)

  if (cmd.slot >= 0 && cmd.slot < arms.loadout.length && cmd.slot !== arms.slot) {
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

  const ready = arms.cooldown === 0 && arms.draw === 0 && arms.reload === 0
  const trigger = fire && (weapon.automatic || !arms.triggerHeld)
  if (trigger && ready && arms.ammo[arms.slot]! > 0) {
    const kick = weapon.recoil[Math.min(arms.burst, weapon.recoil.length - 1)]!
    const spread = spreadOf(weapon, stance)
    const [r1, r2] = randomPair(seed + arms.shots * 7919)
    const angle = r1 * Math.PI * 2
    const radius = Math.sqrt(r2) * spread
    shots.push({
      weapon: weapon.id,
      pitch: cmd.pitch + kick[0] + Math.sin(angle) * radius,
      yaw: cmd.yaw + kick[1] + Math.cos(angle) * radius,
    })
    arms.ammo[arms.slot]! -= 1
    arms.cooldown = weapon.interval
    arms.burst += 1
    arms.idle = 0
    arms.shots += 1
  } else if (!fire) {
    arms.idle += dt
    if (arms.idle >= BURST_RESET) arms.burst = 0
  }
  if (fire && arms.ammo[arms.slot] === 0 && arms.reload === 0 && reloadable(arms) && ready) arms.reload = weapon.reloadSeconds
  arms.triggerHeld = fire
  return { arms, shots }
}
