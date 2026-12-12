import type { BotDifficulty } from '../core/settings'
import { STEP_SECONDS } from '../core/movement'
import type { GameEvent } from '../core/types'
import type { Vec3 } from '../core/vec'
import { World } from '../core/world'

export interface MatchSetup {
  seed: number
  difficulty: BotDifficulty
  bots: number
  minutes: number
  killLimit: number
  economy: boolean
}

export interface MatchRecord {
  setup: MatchSetup
  ended: boolean
  seconds: number
  winner: string | null
  kills: number
  // Deaths nobody caused: falls and leaving the map.
  accidents: number
  // Longest time a bot stayed alive within a metre of the same spot, and whose it was.
  longestIdle: { bot: string; seconds: number; at: Vec3 }
  scores: { name: string; kills: number; deaths: number }[]
}

const IDLE_RADIUS = 1
// Past the clock, a match that has not ended is stuck.
const GRACE_SECONDS = 5

interface Anchor {
  pos: Vec3
  since: number
}

// A whole deathmatch between bots only, played on the host's simulation.
export const simulate = (setup: MatchSetup): MatchRecord => {
  const world = new World(setup.seed)
  world.configure({ bots: setup.bots, botDifficulty: setup.difficulty, minutes: setup.minutes, killLimit: setup.killLimit, economy: setup.economy })
  world.start()
  const anchors = new Map<string, Anchor>()
  const record: MatchRecord = {
    setup,
    ended: false,
    seconds: 0,
    winner: null,
    kills: 0,
    accidents: 0,
    longestIdle: { bot: '', seconds: 0, at: [0, 0, 0] },
    scores: [],
  }
  let seen = world.lastEvent
  const limit = setup.minutes * 60 + GRACE_SECONDS
  const start = world.time

  while (world.phase === 'playing' && world.time - start < limit) {
    world.step(STEP_SECONDS)
    const events: GameEvent[] = world.snapshotFor('', seen).events
    seen = world.lastEvent
    events.forEach((event) => {
      if (event.kind === 'spawn') anchors.delete(event.player)
      if (event.kind !== 'kill' || world.phase === 'lobby') return
      anchors.delete(event.victim)
      if (event.killer && event.killer !== event.victim) record.kills++
      else record.accidents++
    })
    world.roster().forEach((player) => {
      if (!player.alive) return
      const pos = player.sim.body.pos
      const anchor = anchors.get(player.id)
      if (!anchor || Math.hypot(pos[0] - anchor.pos[0], pos[2] - anchor.pos[2]) > IDLE_RADIUS) {
        anchors.set(player.id, { pos: [...pos], since: world.time })
        return
      }
      const idle = world.time - anchor.since
      if (idle > record.longestIdle.seconds) record.longestIdle = { bot: player.name, seconds: idle, at: anchor.pos }
    })
  }

  record.ended = world.phase === 'ended'
  record.seconds = world.time - start
  record.winner = world.roster().find((player) => player.id === world.winner)?.name ?? null
  record.scores = world.roster().map(({ name, kills, deaths }) => ({ name, kills, deaths }))
  return record
}
