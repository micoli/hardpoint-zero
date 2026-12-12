import { useI18n } from '../../i18n/language'

interface Props {
  name: string
  price: number
  owned: boolean
  affordable: boolean
  onBuy: () => void
}

export const BuyRow = ({ name, price, owned, affordable, onBuy }: Props) => {
  const { t } = useI18n()

  return (
    <button className={`buy-row${owned ? ' owned' : ''}`} disabled={owned || !affordable} onClick={onBuy}>
      <span>{name}</span>
      <small>{owned ? t.owned : t.price(price)}</small>
    </button>
  )
}
