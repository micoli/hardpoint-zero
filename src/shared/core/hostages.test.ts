import { describe, expect, it } from 'vitest'
import { follow, FOLLOW_GAP, freshHostage, HOSTAGE_SPEED, stateOf } from './hostages'
import type { Vec3 } from './vec'

describe('hostage', () => {
  it('walks the trail of its leader, not a straight line to them', () => {
    const hostage = freshHostage(0, [0, 0, 0], 0)
    const path: Vec3[] = [[0, 0, -6], [6, 0, -6], [6, 0, 0]]
    path.forEach((point) => follow(hostage, point, 0))
    let leader: Vec3 = [6, 0, 0]
    for (let i = 0; i < 60; i++) follow(hostage, leader, 1 / 60)
    expect(hostage.pos[2]).toBeLessThan(0)
    expect(hostage.pos[0]).toBeCloseTo(0, 1)
    leader = [6, 0, 0]
    for (let i = 0; i < 60 * 8; i++) follow(hostage, leader, 1 / 60)
    expect(Math.hypot(hostage.pos[0] - 6, hostage.pos[2])).toBeLessThanOrEqual(FOLLOW_GAP + 0.1)
  })

  it('stops close behind its leader and never outruns them', () => {
    const hostage = freshHostage(0, [0, 0, 0], 0)
    for (let i = 0; i < 120; i++) follow(hostage, [0, 0, -1], 1 / 60)
    expect(hostage.pos).toEqual([0, 0, 0])
    expect(hostage.speed).toBe(0)
    for (let i = 0; i < 60; i++) follow(hostage, [0, 0, -20 + i * 0.01], 1 / 60)
    expect(hostage.speed).toBeLessThanOrEqual(HOSTAGE_SPEED)
  })

  it('tells whether it is free, led, dead or rescued', () => {
    const hostage = freshHostage(0, [0, 0, 0], 0)
    expect(stateOf(hostage)).toBe('free')
    hostage.leader = 'a'
    expect(stateOf(hostage)).toBe('led')
    hostage.alive = false
    expect(stateOf(hostage)).toBe('dead')
    hostage.alive = true
    hostage.rescued = true
    expect(stateOf(hostage)).toBe('rescued')
  })
})
