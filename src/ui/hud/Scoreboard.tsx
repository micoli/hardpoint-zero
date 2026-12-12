import { useI18n } from '../../i18n/language'
import { TEAM_COLORS, TEAMS, type Team } from '../../shared/core/teams'
import type { RosterEntry } from '../../shared/core/types'

interface Props {
  roster: RosterEntry[]
  selfId: string
  // Round wins per team, in a team mode.
  scores?: Record<Team, number>
}

const ranked = (entries: RosterEntry[]) => [...entries].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)

export const Scoreboard = ({ roster, selfId, scores }: Props) => {
  const { t } = useI18n()
  const groups: { team: Team | null; entries: RosterEntry[] }[] = scores ? TEAMS.map((team) => ({ team, entries: roster.filter((entry) => entry.team === team) })) : [{ team: null, entries: roster }]

  return (
    <div className="scoreboard" role="dialog" aria-label={t.scoreboard}>
      {groups.map(({ team, entries }) => (
        <table key={team ?? 'all'}>
          <thead>
            <tr>
              <th scope="col" style={team ? { color: TEAM_COLORS[team] } : undefined}>
                {team ? `${t.teams[team]} · ${scores?.[team] ?? 0}` : t.player}
              </th>
              <th scope="col">{t.kills}</th>
              <th scope="col">{t.deaths}</th>
            </tr>
          </thead>
          <tbody>
            {ranked(entries).map(({ id, name, color, kills, deaths, connected, bot }) => (
              <tr key={id} className={[id === selfId && 'self', !connected && 'away'].filter(Boolean).join(' ')}>
                <td>
                  <i style={{ background: color }} />
                  {name}
                  {bot && <small> · {t.bot}</small>}
                  {!connected && <small> · {t.away}</small>}
                </td>
                <td>{kills}</td>
                <td>{deaths}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </div>
  )
}
