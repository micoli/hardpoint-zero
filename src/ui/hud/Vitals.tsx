import { useI18n } from '../../i18n/language'

interface Props {
  health: number
  protectedFor: number
}

export const Vitals = ({ health, protectedFor }: Props) => {
  const { t } = useI18n()

  return (
    <div className={`vitals${health <= 30 ? ' low' : ''}`}>
      <span className="cross" aria-hidden>
        ✚
      </span>
      <strong>{health}</strong>
      <div className="bar" aria-hidden>
        <i style={{ width: `${health}%` }} />
      </div>
      {protectedFor > 0 && <small>{t.protected}</small>}
    </div>
  )
}
