import { describe, expect, it } from 'vitest'
import { MAPS, type GameMode } from '../map/map'
import { simulate } from './simulate'

const cases = Object.values(MAPS).flatMap((map) => map.modes.map((mode) => [map.id, mode] as [string, GameMode]))

describe.each(cases)('%s in %s', (map, mode) => {
  const match = simulate({ seed: 7, difficulty: 'normal', bots: 9, minutes: 5, killLimit: 30, economy: false, mode, map, rounds: 4 })
  console.log(`${map} ${mode}: ${match.ended ? `ended after ${match.seconds.toFixed(0)} s` : 'never ended'}, ${match.kills} kills, ${match.accidents} accidents, ${match.longestIdle.bot} idle ${match.longestIdle.seconds.toFixed(1)} s`)

  it('ends', () => expect(match.ended).toBe(true))
  it('has bots fighting', () => expect(match.kills).toBeGreaterThan(0))
  it('has no fatal fall', () => expect(match.accidents).toBe(0))
  it('has no bot stuck', () => expect(match.longestIdle.seconds).toBeLessThan(70))
})
