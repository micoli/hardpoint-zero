import { describe, expect, it } from 'vitest'
import { BOT_DIFFICULTIES, type BotDifficulty } from '../core/settings'
import { simulate, type MatchRecord, type MatchSetup } from './simulate'

const MATCHES = 3
// Bots sit on a site on purpose, so only a very long stay means a bot is stuck.
const MAX_IDLE_SECONDS = 50

const setupFor = (difficulty: BotDifficulty, seed: number): MatchSetup => ({ seed, difficulty, bots: seed % 2 ? 5 : 9, minutes: 5, killLimit: 30, economy: seed === MATCHES, mode: 'bomb', rounds: 4 })

const summary = ({ setup, ended, seconds, winnerTeam, rounds, objectives, accidents, longestIdle }: MatchRecord) =>
  `${setup.difficulty} seed ${setup.seed}, ${setup.bots} bots${setup.economy ? ' (economy)' : ''}: ${ended ? `ended after ${seconds.toFixed(0)} s, won by ${winnerTeam}` : 'never ended'}; ${rounds} rounds, ${objectives.plants} plants, ${objectives.defuses} defuses, ${objectives.explosions} explosions, ${accidents} accidents; ${longestIdle.bot} idle ${longestIdle.seconds.toFixed(1)} s`

describe.each(BOT_DIFFICULTIES)('%s bots in bomb defusal', (difficulty) => {
  const matches = Array.from({ length: MATCHES }, (_, i) => simulate(setupFor(difficulty, i + 1)))
  matches.forEach((match) => console.log(summary(match)))
  const each = matches.map((match) => [match.setup.seed, match] as const)

  it.each(each)('seed %i ends on a team winning enough rounds', (_, match) => {
    expect(match.ended).toBe(true)
    expect(match.winnerTeam).not.toBeNull()
  })

  it('the bomb gets planted and defused somewhere in the matches', () => {
    expect(matches.reduce((sum, match) => sum + match.objectives.plants, 0)).toBeGreaterThan(0)
    expect(matches.reduce((sum, match) => sum + match.objectives.defuses, 0)).toBeGreaterThan(0)
  })

  it.each(each)('seed %i: no bot falls to its death', (_, match) => {
    expect(match.accidents).toBe(0)
  })

  it.each(each)('seed %i: no bot stays stuck', (_, match) => {
    expect(match.longestIdle.seconds).toBeLessThan(MAX_IDLE_SECONDS)
  })
})
