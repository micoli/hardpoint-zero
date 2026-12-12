import { describe, expect, it } from 'vitest'
import { BOT_DIFFICULTIES, type BotDifficulty } from '../core/settings'
import { simulate, type MatchRecord, type MatchSetup } from './simulate'

const MATCHES = 3
// Defenders wait by their flag on purpose, so only a very long stay means a bot is stuck.
const MAX_IDLE_SECONDS = 60

const setupFor = (difficulty: BotDifficulty, seed: number): MatchSetup => ({ seed, difficulty, bots: seed % 2 ? 5 : 9, minutes: 5, killLimit: 30, economy: seed === MATCHES, mode: 'flag' })

const summary = ({ setup, ended, seconds, winnerTeam, objectives, kills, accidents, longestIdle }: MatchRecord) =>
  `${setup.difficulty} seed ${setup.seed}, ${setup.bots} bots${setup.economy ? ' (economy)' : ''}: ${ended ? `ended after ${seconds.toFixed(0)} s, won by ${winnerTeam}` : 'never ended'}; ${objectives.captures} captures, ${kills} kills, ${accidents} accidents; ${longestIdle.bot} idle ${longestIdle.seconds.toFixed(1)} s`

const played = Object.fromEntries(BOT_DIFFICULTIES.map((difficulty) => [difficulty, Array.from({ length: MATCHES }, (_, i) => simulate(setupFor(difficulty, i + 1)))])) as Record<BotDifficulty, MatchRecord[]>

describe('capture the flag', () => {
  it('a bot with nobody to stop it takes the flag and brings it home', () => {
    const match = simulate({ ...setupFor('normal', 1), bots: 1 })
    expect(match.ended).toBe(true)
    expect(match.objectives.captures).toBeGreaterThanOrEqual(1)
  })
})

describe.each(BOT_DIFFICULTIES)('%s bots in capture the flag', (difficulty) => {
  const matches = played[difficulty]
  matches.forEach((match) => console.log(summary(match)))
  const each = matches.map((match) => [match.setup.seed, match] as const)

  it.each(each)('seed %i ends on the capture limit or the clock', (_, match) => {
    expect(match.ended).toBe(true)
  })

  it.each(each)('seed %i: bots find and fight each other', (_, match) => {
    expect(match.kills).toBeGreaterThan(0)
  })

  it.each(each)('seed %i: no bot falls to its death', (_, match) => {
    expect(match.accidents).toBe(0)
  })

  it.each(each)('seed %i: no bot stays stuck', (_, match) => {
    expect(match.longestIdle.seconds).toBeLessThan(MAX_IDLE_SECONDS)
  })
})
