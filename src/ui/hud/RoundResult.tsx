import { useI18n } from '../../i18n/language'
import { TEAM_COLORS } from '../../shared/core/teams'
import type { RoundView } from '../../shared/core/types'

export const RoundResult = ({ round }: { round: RoundView | null }) => {
  const { t } = useI18n()
  if (round?.stage !== 'over' || !round.winner) return null

  return (
    <div className="round-result" role="status">
      <strong style={{ color: TEAM_COLORS[round.winner] }}>{t.roundWon(t.teams[round.winner])}</strong>
      {round.reason && <span>{t.roundReasons[round.reason]}</span>}
    </div>
  )
}
