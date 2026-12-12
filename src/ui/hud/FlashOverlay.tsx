import { useI18n } from '../../i18n/language'

// Pure white while the blindness lasts, fading out over its last second.
export const FlashOverlay = ({ seconds }: { seconds: number }) => {
  const { t } = useI18n()
  if (seconds <= 0) return null

  return (
    <div className="flash-overlay" style={{ opacity: Math.min(1, seconds) }} role="status" aria-label={t.flashed} />
  )
}
