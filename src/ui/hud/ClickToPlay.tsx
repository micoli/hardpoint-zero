import { useI18n } from '../../i18n/language'

export const ClickToPlay = ({ onPlay }: { onPlay: () => void }) => {
  const { t } = useI18n()

  return (
    <button className="click-to-play" onClick={onPlay}>
      <strong>{t.clickToPlay}</strong>
      <small>{t.clickToPlayHint}</small>
    </button>
  )
}
