import type { BotDifficulty } from '../core/settings'
import { STEP_SECONDS } from '../core/movement'
import { ROUND_PAUSE_SECONDS, ROUND_SECONDS } from '../core/config'
import { FUSE_SECONDS } from '../core/bomb'
import type { GameMode } from '../map/map'
import type { Team } from '../core/teams'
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
  mode?: GameMode
  map?: string
  // Rounds a team has to win, in a round-based mode.
  rounds?: number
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
  // Round-based modes.
  rounds: number
  winnerTeam: Team | null
  objectives: { plants: number; defuses: number; explosions: number; rescues: number; captures: number }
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
  world.configure({ bots: setup.bots, botDifficulty: setup.difficulty, minutes: setup.minutes, killLimit: setup.killLimit, economy: setup.economy, mode: setup.mode ?? 'deathmatch', map: setup.map ?? world.settings.map, rounds: setup.rounds ?? 8 })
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
    rounds: 0,
    winnerTeam: null,
    objectives: { plants: 0, defuses: 0, explosions: 0, rescues: 0, captures: 0 },
  }
  let seen = world.lastEvent
  const rounds = world.roundBased ? 2 * world.settings.rounds - 1 : 0
  const limit = rounds > 0 ? rounds * (ROUND_SECONDS + FUSE_SECONDS + ROUND_PAUSE_SECONDS) + GRACE_SECONDS : setup.minutes * 60 + GRACE_SECONDS
  const start = world.time

  while (world.phase === 'playing' && world.time - start < limit) {
    world.step(STEP_SECONDS)
    const events: GameEvent[] = world.snapshotFor('', seen).events
    seen = world.lastEvent
    events.forEach((event) => {
      if (event.kind === 'spawn') anchors.delete(event.player)
      if (event.kind === 'round') record.rounds++
      if (event.kind === 'bomb' && event.action === 'plant') record.objectives.plants++
      if (event.kind === 'bomb' && event.action === 'defuse') record.objectives.defuses++
      if (event.kind === 'bomb' && event.action === 'explode') record.objectives.explosions++
      if (event.kind === 'hostage' && event.action === 'rescued') record.objectives.rescues++
      if (event.kind === 'flag' && event.action === 'captured') record.objectives.captures++
      if (event.kind !== 'kill' || world.phase === 'lobby') return
      anchors.delete(event.victim)
      if (event.killer && event.killer !== event.victim) record.kills++
      else if (!event.killer && !event.zone) record.accidents++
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
  record.winnerTeam = world.winnerTeam
  record.seconds = world.time - start
  record.winner = world.roster().find((player) => player.id === world.winner)?.name ?? null
  record.scores = world.roster().map(({ name, kills, deaths }) => ({ name, kills, deaths }))
  return record
}
