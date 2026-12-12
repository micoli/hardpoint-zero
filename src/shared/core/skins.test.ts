import { describe, expect, it } from 'vitest'
import { resolveSkin, skinsFor, SKINS } from './skins'
import { TEAMS } from './teams'

describe('skins', () => {
  it('offers three skins per team and three neutral ones, with distinct ids and colours', () => {
    expect(skinsFor('vanguard')).toHaveLength(3)
    expect(skinsFor('syndicate')).toHaveLength(3)
    expect(skinsFor(null)).toHaveLength(3)
    expect(new Set(SKINS.map(({ id }) => id)).size).toBe(SKINS.length)
    expect(new Set(SKINS.map(({ color }) => color)).size).toBe(SKINS.length)
  })

  it('keeps the pick when it suits the team', () => {
    expect(resolveSkin('crimson', 'syndicate')?.id).toBe('crimson')
    expect(resolveSkin('moss', null)?.id).toBe('moss')
  })

  it('falls back to the first skin of the team when the pick does not suit it', () => {
    TEAMS.forEach((team) => {
      expect(resolveSkin('moss', team)).toEqual(skinsFor(team)[0])
      expect(resolveSkin(null, team)).toEqual(skinsFor(team)[0])
    })
    expect(resolveSkin('azure', 'syndicate')?.team).toBe('syndicate')
  })

  it('leaves free-for-all players with their own colour unless they picked a neutral skin', () => {
    expect(resolveSkin(null, null)).toBeNull()
    expect(resolveSkin('azure', null)).toBeNull()
  })
})
