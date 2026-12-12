import { useI18n } from '../../i18n/language'
import { TEAM_COLORS } from '../../shared/core/teams'
import type { Phase, RosterEntry } from '../../shared/core/types'
import type { MatchInfo } from './matchInfo'

interface Props {
  phase: Phase
  clock: number
  roster: RosterEntry[]
  selfId: string
  match: MatchInfo
}

const format = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

export const MatchClock = ({ phase, clock, roster, selfId, match }: Props) => {
  const { t } = useI18n()
  if (phase === 'lobby') return <div className="match-clock warmup">{t.lobbyTitle}</div>
  if (match.mode !== 'deathmatch') {
    return (
      <div className="match-clock teams">
        <div>
          <b style={{ color: TEAM_COLORS.vanguard }}>{match.scores.vanguard}</b>
          <strong>{format(clock)}</strong>
          <b style={{ color: TEAM_COLORS.syndicate }}>{match.scores.syndicate}</b>
        </div>
        {match.round && <span>{t.roundNumber(match.round.number)}</span>}
      </div>
    )
  }
  const self = roster.find((player) => player.id === selfId)
  const best = Math.max(0, ...roster.map((player) => player.kills))

  return (
    <div className="match-clock">
      <strong>{format(clock)}</strong>
      <span>
        {self?.kills ?? 0} · {best} / {match.killLimit}
      </span>
    </div>
  )
}
