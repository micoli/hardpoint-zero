import { describe, expect, it } from 'vitest'
import { World } from './world'

const rosterOf = (world: World, id: string) => world.snapshotFor('a', 0).roster.find((entry) => entry.id === id)!

describe('skin choice', () => {
  it('colours a free-for-all player with the neutral skin they picked', () => {
    const world = new World(1)
    world.add('a', 'Ada')
    world.setSkin('a', 'violet')
    expect(rosterOf(world, 'a')).toMatchObject({ skin: 'violet', color: '#b36ae2' })
  })

  it('ignores a team skin in a free-for-all match', () => {
    const world = new World(1)
    world.add('a', 'Ada')
    const before = rosterOf(world, 'a').color
    world.setSkin('a', 'azure')
    expect(rosterOf(world, 'a')).toMatchObject({ skin: null, color: before })
  })

  it('dresses team players in a skin of their team, the pick kept when it fits', () => {
    const world = new World(1)
    world.add('a', 'Ada')
    world.add('b', 'Bob')
    world.configure({ mode: 'flag' })
    const [a, b] = ['a', 'b'].map((id) => rosterOf(world, id))
    expect([a!.team, b!.team].sort()).toEqual(['syndicate', 'vanguard'])
    const pick = a!.team === 'vanguard' ? 'lagoon' : 'crimson'
    world.setSkin('a', pick)
    world.setSkin('b', pick)
    expect(rosterOf(world, 'a').skin).toBe(pick)
    expect(rosterOf(world, 'b').skin).not.toBe(pick)
    expect(rosterOf(world, 'b').skin).not.toBeNull()
  })

  it('survives a save', () => {
    const world = new World(1)
    world.add('a', 'Ada')
    world.setSkin('a', 'sand')
    expect(rosterOf(World.restore(world.save()), 'a').skin).toBe('sand')
  })
})
