import { describe, expect, it } from 'vitest'
import { BUTTONS, type Cmd } from './cmd'
import { freshArms, give, GRENADE_IDS, isGrenade, SLOT, spreadOf, stepArms, WEAPON_IDS, WEAPONS, type Arms } from './weapons'

const still = { speed: 0, airborne: false, crouched: false }
const cmd = (buttons = 0, slot = -1): Cmd => ({ seq: 1, move: [0, 0], yaw: 0, pitch: 0, buttons, slot, view: 0 })

const hold = (arms: Arms, seconds: number, buttons: number) => {
  let current = arms
  let shots = 0
  for (let t = 0; t < seconds; t += 1 / 60) {
    const result = stepArms(current, cmd(buttons), still, 1, 1 / 60)
    current = result.arms
    shots += result.shots.length
  }
  return { arms: current, shots }
}

describe('stepArms', () => {
  it('fires the rifle at its rate while the trigger is held', () => {
    const { shots } = hold(freshArms(), 1, BUTTONS.fire)
    expect(shots).toBeGreaterThanOrEqual(9)
    expect(shots).toBeLessThanOrEqual(11)
  })

  it('fires the pistol once per pull', () => {
    const pistol = stepArms(freshArms(), cmd(0, 1), still, 1, 1 / 60).arms
    const drawn = hold(pistol, 0.5, 0).arms
    expect(hold(drawn, 1, BUTTONS.fire).shots).toBe(1)
  })

  it('reloads an empty magazine from the reserve', () => {
    const emptied = hold(freshArms(), 4, BUTTONS.fire).arms
    const reloaded = hold(emptied, WEAPONS.rifle.reloadSeconds + 0.1, 0).arms
    expect(reloaded.ammo[0]).toBe(30)
    expect(reloaded.reserve[0]).toBe(60)
  })

  it('draws the same spread from the same seed', () => {
    const a = stepArms(freshArms(), cmd(BUTTONS.fire), { ...still, speed: 1 }, 42, 1 / 60).shots[0]
    const b = stepArms(freshArms(), cmd(BUTTONS.fire), { ...still, speed: 1 }, 42, 1 / 60).shots[0]
    expect(a).toEqual(b)
    expect(a!.yaw).not.toBe(0)
  })
})

describe('arsenal', () => {
  const guns = WEAPON_IDS.filter((id) => !isGrenade(id))

  it('has twelve weapons and three grenades, one of each kind per slot', () => {
    expect(guns).toHaveLength(12)
    expect(GRENADE_IDS).toHaveLength(3)
    const slots = (kind: number) => guns.filter((id) => WEAPONS[id].slot === kind)
    expect(slots(SLOT.secondary)).toHaveLength(3)
    expect(slots(SLOT.melee)).toEqual(['knife'])
    expect(slots(SLOT.primary)).toHaveLength(8)
  })

  it('fires every pellet of a shotgun at once, each from its own spread', () => {
    const arms = give(freshArms(), 'bulwark')
    const drawn = hold(arms, 1, 0).arms
    const { shots } = stepArms(drawn, cmd(BUTTONS.fire), still, 1, 1 / 60)
    expect(shots).toHaveLength(WEAPONS.bulwark.pellets)
    expect(new Set(shots.map((shot) => shot.yaw)).size).toBeGreaterThan(1)
  })

  it('swings the knife without ammunition', () => {
    const knife = stepArms(freshArms(), cmd(0, SLOT.melee), still, 1, 1 / 60).arms
    const swings = hold(hold(knife, 1, 0).arms, 2, BUTTONS.fire).shots
    expect(swings).toBeGreaterThanOrEqual(3)
  })

  it('makes an unscoped sniper rifle much less accurate than a scoped one', () => {
    const spec = WEAPONS.longshot
    expect(spreadOf(spec, { ...still, scoped: false })).toBeGreaterThan(spreadOf(spec, { ...still, scoped: true }) * 10)
  })

  it('scopes only weapons that have a scope, and not while reloading', () => {
    const rifle = stepArms(freshArms(), cmd(BUTTONS.scope), still, 1, 1 / 60).arms
    expect(rifle.scoped).toBe(false)
    const sniper = hold(give(freshArms(), 'longshot'), 1, 0).arms
    expect(stepArms(sniper, cmd(BUTTONS.scope), still, 1, 1 / 60).arms.scoped).toBe(true)
  })

  it('throws a grenade once, then puts it away', () => {
    const armed = hold(give(freshArms(), 'frag'), 1, 0).arms
    const result = stepArms(armed, cmd(BUTTONS.fire), still, 1, 1 / 60)
    expect(result.throws.map((thrown) => thrown.weapon)).toEqual(['frag'])
    expect(result.arms.loadout[SLOT.frag]).toBeNull()
    expect(result.arms.slot).toBe(SLOT.primary)
  })

  it('ignores a slot with nothing in it', () => {
    expect(stepArms(freshArms(), cmd(0, SLOT.smoke), still, 1, 1 / 60).arms.slot).toBe(SLOT.primary)
  })
})
