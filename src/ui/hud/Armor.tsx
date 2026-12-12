import { useI18n } from '../../i18n/language'

interface Props {
  armor: number
  helmet: boolean
}

export const Armor = ({ armor, helmet }: Props) => {
  const { t } = useI18n()
  if (armor === 0 && !helmet) return null

  return (
    <div className="armor" title={`${t.vest} / ${t.helmet}`}>
      <span aria-hidden>{helmet ? '⛑' : '🛡'}</span>
      <strong>{armor}</strong>
    </div>
  )
}
