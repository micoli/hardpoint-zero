import { describe, expect, it } from 'vitest'
import { MAPS } from '../../../src/shared/map/map'
import { addBlock, addFlag, addHostage, addRescueZone, addProp, addSite, addSpawn, emptyMap, fieldsOf, moveBy, pickAt, positionOf, remove, rotate, snap, toggleMode } from './model'

describe('map editor model', () => {
  it('picks entities before the blocks they stand on, and the highest block', () => {
    const map = emptyMap('test', 'Test')
    addBlock(map, [0, 0], [10, 10], 0, 3, 'brick')
    const spawn = addSpawn(map, 'vanguard', 5, 5)
    expect(pickAt(map, 5.2, 5)).toEqual(spawn)
    expect(pickAt(map, 8, 8)).toEqual({ kind: 'block', index: map.blocks.length - 1 })
    expect(pickAt(map, -40, 0)).toBeNull()
  })

  it('moves and removes what it adds', () => {
    const map = emptyMap('test', 'Test')
    const site = addSite(map, 2, 3)
    addSite(map, 9, 9)
    expect(map.sites!.map(({ id }) => id)).toEqual(['A', 'B'])
    moveBy(map, site, 1, -1)
    expect(positionOf(map, site)).toEqual([3, 0, 2])
    remove(map, site)
    remove(map, { kind: 'site', index: 0 })
    expect(map.sites).toBeUndefined()
  })

  it('adds, finds and removes rescue zones', () => {
    const map = emptyMap('test', 'Test')
    const zone = addRescueZone(map, 5, 5)
    expect(pickAt(map, 5.3, 5)).toEqual(zone)
    expect(fieldsOf(map, zone).find(({ label }) => label === 'id')!.value).toBe('R1')
    remove(map, zone)
    expect(map.rescueZones).toBeUndefined()
  })

  it('keeps one flag per team and drops empty lists', () => {
    const map = emptyMap('test', 'Test')
    addFlag(map, 'vanguard', 1, 1)
    const flag = addFlag(map, 'vanguard', 4, 4)
    expect(map.flags).toEqual({ vanguard: [4, 0, 4] })
    remove(map, flag)
    expect(map.flags).toBeUndefined()
    const hostage = addHostage(map, 0, 0)
    remove(map, hostage)
    expect(map.hostages).toBeUndefined()
  })

  it('rotates props by quarter turns and spawns by an eighth', () => {
    const map = emptyMap('test', 'Test')
    const prop = addProp(map, 'crate', 0, 0)
    rotate(map, prop)
    expect(map.props[0]!.turns).toBe(1)
    const spawn = addSpawn(map, null, 0, 0)
    rotate(map, spawn)
    expect(map.spawns[0]!.yaw).toBeCloseTo(Math.PI / 4, 2)
  })

  it('edits through its fields and refuses what is not a number', () => {
    const map = emptyMap('test', 'Test')
    const spawn = addSpawn(map, null, 0, 0)
    const fields = fieldsOf(map, spawn)
    fields.find(({ label }) => label === 'x')!.set('7.5')
    fields.find(({ label }) => label === 'z')!.set('abc')
    fields.find(({ label }) => label === 'team')!.set('syndicate')
    expect(map.spawns[0]).toMatchObject({ at: [7.5, 0, 0], team: 'syndicate' })
  })

  it('declares modes in their canonical order', () => {
    const map = emptyMap('test', 'Test')
    toggleMode(map, 'bomb', true)
    toggleMode(map, 'deathmatch', false)
    toggleMode(map, 'flag', true)
    expect(map.modes).toEqual(['bomb', 'flag'])
  })

  it('snaps to a grid', () => {
    expect(snap(2.6, 0.5)).toBe(2.5)
    expect(snap(2.6, 0)).toBe(2.6)
  })

  it('reads a game map unchanged', () => {
    const map = structuredClone(MAPS.saltworks!)
    expect(pickAt(map, -26, -26)).toMatchObject({ kind: 'spawn' })
  })
})
