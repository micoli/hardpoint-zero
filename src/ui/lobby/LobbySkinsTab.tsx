import { useI18n } from '../../i18n/language'
import { resolveSkin, skinsFor } from '../../shared/core/skins'
import type { Team } from '../../shared/core/teams'

interface Props {
  // Null in a free-for-all match.
  team: Team | null
  current: string | null
  onPick?: (skin: string) => void
}

export const LobbySkinsTab = ({ team, current, onPick }: Props) => {
  const { t } = useI18n()
  const worn = resolveSkin(current, team)?.id

  return (
    <div className="skins">
      <p className="setting-note">{t.skinHint}</p>
      <div className="swatches">
        {skinsFor(team).map(({ id, color }) => (
          <button key={id} type="button" title={t.skinNames[id]} aria-label={t.skinNames[id]} aria-pressed={id === worn} style={{ background: color }} onClick={() => onPick?.(id)} />
        ))}
      </div>
    </div>
  )
}
