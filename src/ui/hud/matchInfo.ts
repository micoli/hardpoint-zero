import type { Team } from '../../shared/core/teams'
import type { ObjectiveView, RoundView } from '../../shared/core/types'
import type { GameMode } from '../../shared/map/map'

// What the match looks like beyond the player's own body: mode, score, round and objective.
export interface MatchInfo {
  mode: GameMode
  killLimit: number
  scores: Record<Team, number>
  round: RoundView | null
  objective: ObjectiveView | null
}

export const SOLO_MATCH: MatchInfo = { mode: 'deathmatch', killLimit: 30, scores: { vanguard: 0, syndicate: 0 }, round: null, objective: null }
