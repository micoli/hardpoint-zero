import { useI18n } from '../../i18n/language'
import type { Phase, RosterEntry } from '../../shared/core/types'

interface Props {
  phase: Phase
  clock: number
  roster: RosterEntry[]
  selfId: string
  killLimit: number
}

const format = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

export const MatchClock = ({ phase, clock, roster, selfId, killLimit }: Props) => {
  const { t } = useI18n()
  if (phase === 'lobby') return <div className="match-clock warmup">{t.lobbyTitle}</div>
  const self = roster.find((player) => player.id === selfId)
  const best = Math.max(0, ...roster.map((player) => player.kills))

  return (
    <div className="match-clock">
      <strong>{format(clock)}</strong>
      <span>
        {self?.kills ?? 0} · {best} / {killLimit}
      </span>
    </div>
  )
}
