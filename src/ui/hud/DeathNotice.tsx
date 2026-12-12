import { useI18n } from '../../i18n/language'
import type { RosterEntry } from '../../shared/core/types'

interface Props {
  killedBy: string | null
  respawnIn: number
  roster: RosterEntry[]
  selfId: string
}

export const DeathNotice = ({ killedBy, respawnIn, roster, selfId }: Props) => {
  const { t } = useI18n()
  const killer = roster.find((player) => player.id === killedBy)

  return (
    <div className="death-notice">
      <strong>{killer && killedBy !== selfId ? t.killedBy(killer.name) : t.fell}</strong>
      {respawnIn > 0 && <span>{t.respawnIn(respawnIn)}</span>}
    </div>
  )
}
