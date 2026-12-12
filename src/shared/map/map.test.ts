import { describe, expect, it } from 'vitest'
import { bodyBox, STAND_HEIGHT } from '../core/movement'
import { overlaps } from '../physics/box'
import { MAPS, propBox, solidsOf } from './map'
import { validateMap } from './validate'

describe.each(Object.values(MAPS))('map $id', (map) => {
  it('has room to stand on every spawn', () => {
    map.spawns.forEach(({ at }) => {
      const box = bodyBox([at[0], at[1] + 0.01, at[2]], STAND_HEIGHT)
      expect(solidsOf(map).filter((solid) => overlaps(box, solid))).toEqual([])
    })
  })

  it('has enough spawns for a full deathmatch', () => {
    expect(map.spawns.length).toBeGreaterThanOrEqual(10)
  })

  it('stands no prop inside a block', () => {
    map.props.forEach((prop) => {
      const box = propBox(prop)
      const shrunk = { min: box.min.map((v) => v + 0.01), max: box.max.map((v) => v - 0.01) } as typeof box
      expect(map.blocks.filter((block) => overlaps(shrunk, block))).toEqual([])
    })
  })
})

describe.each(Object.values(MAPS))('map $id validation', (map) => {
  it('has no error', () => {
    expect(validateMap(map).filter(({ level }) => level === 'error')).toEqual([])
  })

  it('is fair to both teams', () => {
    expect(validateMap(map).filter(({ level }) => level === 'warning')).toEqual([])
  })
})
