import { describe, expect, it } from 'vitest'
import { BUTTONS, type Cmd } from './cmd'
import { freshArms, stepArms, WEAPONS, type Arms } from './weapons'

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
