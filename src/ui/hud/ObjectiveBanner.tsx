import { useI18n } from '../../i18n/language'
import type { ObjectiveView } from '../../shared/core/types'

interface Props {
  objective: ObjectiveView | null
  carrying: boolean
  hint: 'plant' | 'defuse' | 'rescue' | null
  progress: number
  // The player leads a hostage.
  leading?: boolean
}

export const ObjectiveBanner = ({ objective, carrying, hint, progress, leading = false }: Props) => {
  const { t } = useI18n()
  if (objective?.kind === 'hostage') {
    const left = objective.hostages.filter(({ state }) => state === 'free' || state === 'led').length
    const message = hint === 'rescue' ? t.rescueHint : leading ? t.leadHostage : t.hostagesLeft(left)
    return (
      <div className="objective-banner" role="status">
        <span>{message}</span>
        {progress > 0 && <progress value={progress} max={1} />}
      </div>
    )
  }
  if (objective?.kind !== 'bomb') return null
  const message =
    hint === 'plant'
      ? t.plantHint
      : hint === 'defuse'
        ? t.defuseHint
        : objective.state === 'planted'
          ? t.bombPlanted(objective.site ?? '')
          : objective.state === 'dropped'
            ? t.bombDropped
            : carrying
              ? t.carryingBomb
              : null
  if (!message && progress === 0) return null

  return (
    <div className="objective-banner" role="status">
      {message && <span>{message}</span>}
      {progress > 0 && <progress value={progress} max={1} />}
    </div>
  )
}
