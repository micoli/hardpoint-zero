import { useI18n } from '../../i18n/language'
import type { RosterEntry } from '../../shared/core/types'

interface Props {
  roster: RosterEntry[]
  selfId: string
}

export const Scoreboard = ({ roster, selfId }: Props) => {
  const { t } = useI18n()
  const ranked = [...roster].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)

  return (
    <div className="scoreboard" role="dialog" aria-label={t.scoreboard}>
      <table>
        <thead>
          <tr>
            <th scope="col">{t.player}</th>
            <th scope="col">{t.kills}</th>
            <th scope="col">{t.deaths}</th>
          </tr>
        </thead>
        <tbody>
          {ranked.map(({ id, name, color, kills, deaths, connected, bot }) => (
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
    </div>
  )
}
