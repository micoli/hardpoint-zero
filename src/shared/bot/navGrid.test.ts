import { describe, expect, it } from 'vitest'
import { MAPS } from '../map/map'
import { findPath, navGridOf, nearestNode } from './navGrid'

describe.each(Object.values(MAPS))('navigation grid of $name', (map) => {
  const grid = navGridOf(map)

  it('puts every spawn on the grid', () => {
    map.spawns.forEach(({ at }) => expect(nearestNode(grid, at)).not.toBeNull())
  })

  it('links every spawn to every other, platforms included, both ways', () => {
    const [first, ...rest] = map.spawns.map(({ at }) => nearestNode(grid, at)!.id)
    rest.forEach((id) => {
      expect(findPath(grid, first!, id)).not.toBeNull()
      expect(findPath(grid, id, first!)).not.toBeNull()
    })
  })

})
