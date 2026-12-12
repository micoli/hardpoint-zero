import { useI18n } from '../../i18n/language'

export const Money = ({ amount }: { amount: number }) => {
  const { t } = useI18n()

  return <strong className="money">{t.money(amount)}</strong>
}
