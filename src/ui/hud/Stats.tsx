import { useI18n } from '../../i18n/language'

export const Stats = ({ fps, ping }: { fps: number; ping: number | null }) => {
  const { t } = useI18n()

  return (
    <div className="stats">
      {fps} {t.fps}
      {ping !== null && ` · ${ping} ms`}
    </div>
  )
}
