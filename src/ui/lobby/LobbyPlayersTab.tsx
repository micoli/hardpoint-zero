import { useI18n } from '../../i18n/language'
import type { RosterEntry } from '../../shared/core/types'

interface Props {
  roster: RosterEntry[]
  selfId: string
  host: string
}

export const LobbyPlayersTab = ({ roster, selfId, host }: Props) => {
  const { t } = useI18n()

  return (
    <ul className="players">
      {roster
        .filter((player) => player.connected)
        .map(({ id, name, color, bot, team }) => (
          <li key={id}>
            <i style={{ background: color }} />
            <span className="player-name">{name}</span>
            <small>
              {team && `${t.teams[team]} `}
              {bot && t.bot}
              {id === selfId && t.you}
              {id === host && ` ${t.host}`}
            </small>
          </li>
        ))}
    </ul>
  )
}
