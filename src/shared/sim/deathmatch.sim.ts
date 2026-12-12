import { describe, expect, it } from 'vitest'
import { BOT_DIFFICULTIES, type BotDifficulty } from '../core/settings'
import { simulate, type MatchRecord, type MatchSetup } from './simulate'

const MATCHES = 5

// Odd seeds play 5 bots, even seeds 9, so that small and crowded matches both get played; the last seeds pay for weapons.
const setupFor = (difficulty: BotDifficulty, seed: number): MatchSetup => ({ seed, difficulty, bots: seed % 2 ? 5 : 9, minutes: 5, killLimit: 30, economy: seed > MATCHES - 2 })

// A bot holding a corner for a while is fine; one that never leaves it is stuck.
const MAX_IDLE_SECONDS = 15
// Bots must find each other: at least this many kills per bot and per minute of play.
const MIN_KILL_RATE = 0.4

const summary = ({ setup, ended, seconds, winner, kills, accidents, longestIdle }: MatchRecord) =>
  `${setup.difficulty} seed ${setup.seed}, ${setup.bots} bots${setup.economy ? ' (economy)' : ''}: ${ended ? `ended after ${seconds.toFixed(0)} s, won by ${winner}` : 'never ended'}; ${kills} kills, ${accidents} accidents; ${longestIdle.bot} idle ${longestIdle.seconds.toFixed(1)} s at ${longestIdle.at.map((v) => v.toFixed(1)).join(', ')}`

const { SIM_SEED, SIM_DIFFICULTY } = import.meta.env

describe.runIf(SIM_SEED)('replay', () => {
  it(`prints seed ${SIM_SEED}`, () => {
    const difficulties = SIM_DIFFICULTY ? [SIM_DIFFICULTY as BotDifficulty] : BOT_DIFFICULTIES
    difficulties.forEach((difficulty) => {
      const match = simulate(setupFor(difficulty, Number(SIM_SEED)))
      console.log(summary(match))
      console.table(match.scores)
    })
  })
})

describe.skipIf(SIM_SEED).each(BOT_DIFFICULTIES)('%s bots in deathmatch', (difficulty) => {
  const matches = SIM_SEED ? [] : Array.from({ length: MATCHES }, (_, i) => simulate(setupFor(difficulty, i + 1)))
  matches.forEach((match) => console.log(summary(match)))

  it.each(matches.map((match) => [match.setup.seed, match] as const))('seed %i ends by the kill limit or the clock', (_, match) => {
    expect(match.ended).toBe(true)
  })

  it.each(matches.map((match) => [match.setup.seed, match] as const))('seed %i: bots find and fight each other', (_, match) => {
    expect(match.kills / match.setup.bots / (match.seconds / 60)).toBeGreaterThanOrEqual(MIN_KILL_RATE)
  })

  it.each(matches.map((match) => [match.setup.seed, match] as const))('seed %i: no bot falls to its death or leaves the map', (_, match) => {
    expect(match.accidents).toBe(0)
  })

  it.each(matches.map((match) => [match.setup.seed, match] as const))('seed %i: no bot stays stuck', (_, match) => {
    expect(match.longestIdle.seconds).toBeLessThan(MAX_IDLE_SECONDS)
  })
})
