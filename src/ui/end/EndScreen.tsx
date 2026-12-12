import { useI18n } from '../../i18n/language'
import type { HostControls } from '../../net/session'
import { TEAM_COLORS, type Team } from '../../shared/core/teams'
import type { RosterEntry } from '../../shared/core/types'
import { Scoreboard } from '../hud/Scoreboard'

interface Props {
  roster: RosterEntry[]
  selfId: string
  winner: string | null
  winnerTeam?: Team | null
  scores?: Record<Team, number>
  controls?: HostControls
}

export const EndScreen = ({ roster, selfId, winner, winnerTeam = null, scores, controls }: Props) => {
  const { t } = useI18n()
  const champion = roster.find((player) => player.id === winner)

  return (
    <div className="end-screen">
      {winnerTeam ? <h2 style={{ color: TEAM_COLORS[winnerTeam] }}>{t.teamWon(t.teams[winnerTeam])}</h2> : <h2 style={{ color: champion?.color }}>{champion ? t.winner(champion.name) : t.draw}</h2>}
      <Scoreboard roster={roster} selfId={selfId} scores={scores} />
      {controls ? (
        <button className="primary" onClick={controls.backToLobby}>
          {t.backToLobby}
        </button>
      ) : (
        <p className="waiting">{t.waitingNext}</p>
      )}
    </div>
  )
}
