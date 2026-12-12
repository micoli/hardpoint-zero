import { describe, expect, it } from 'vitest'
import type { Cmd } from '../shared/core/cmd'
import { spawnBody } from '../shared/core/movement'
import { simulate } from '../shared/core/player'
import { freshArms } from '../shared/core/weapons'
import { mapOf } from '../shared/map/map'
import { Predictor } from './prediction'

const map = mapOf('saltworks')
const cmd = (seq: number): Cmd => ({ seq, move: [0, 1], yaw: 0, pitch: 0, buttons: 0, slot: -1, view: 0 })

describe('Predictor', () => {
  it('lands where the host does once acknowledged commands are replaced by its state', () => {
    const start = { body: spawnBody([0, 0, 25]), arms: freshArms() }
    const predictor = new Predictor(map, 1)
    predictor.reconcile(start, 0)
    for (let seq = 1; seq <= 10; seq++) predictor.push(cmd(seq))
    let host = start
    for (let seq = 1; seq <= 6; seq++) host = simulate(host, cmd(seq), map, 1).sim
    const before = predictor.sim!.body.pos
    const { offset } = predictor.reconcile(host, 6)
    expect(predictor.sim!.body.pos).toEqual(before)
    expect(offset).toEqual([0, 0, 0])
    expect(predictor.backlog).toBe(4)
  })

  it('stops predicting while the player is dead but keeps counting commands', () => {
    const predictor = new Predictor(map, 1)
    predictor.reconcile({ body: spawnBody([0, 0, 25]), arms: freshArms() }, 0)
    predictor.push(cmd(1))
    predictor.reconcile(null, 1)
    predictor.push(cmd(2))
    expect(predictor.sim).toBeNull()
    expect(predictor.backlog).toBe(1)
  })
})
