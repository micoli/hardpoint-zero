import type { KillEntry } from '../../game/hudStore'
import type { RosterEntry } from '../../shared/core/types'
import { WEAPONS } from '../../shared/core/weapons'

interface Props {
  entries: KillEntry[]
  roster: RosterEntry[]
  selfId: string
}

export const KillFeed = ({ entries, roster, selfId }: Props) => {
  const player = (id: string | null) => roster.find((entry) => entry.id === id)

  return (
    <ul className="kill-feed">
      {entries.map(({ id, killer, victim, weapon, head }) => {
        const from = player(killer)
        const to = player(victim)
        const mine = killer === selfId || victim === selfId
        return (
          <li key={id} className={mine ? 'mine' : undefined}>
            {from && killer !== victim && <span style={{ color: from.color }}>{from.name}</span>}
            <small>
              {weapon ? WEAPONS[weapon].name : '☠'}
              {head && ' ⌖'}
            </small>
            <span style={{ color: to?.color }}>{to?.name ?? '?'}</span>
          </li>
        )
      })}
    </ul>
  )
}
