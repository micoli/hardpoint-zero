import type { MouseEvent } from 'react'
import { useI18n } from '../../i18n/language'

interface Props {
  code: string
  onInvite: () => void
}

export const InviteButton = ({ code, onInvite }: Props) => {
  const { t } = useI18n()

  const invite = ({ currentTarget }: MouseEvent<HTMLButtonElement>) => {
    currentTarget.blur()
    onInvite()
  }

  return (
    <button title={t.invite} onClick={invite}>
      {t.invite} : {code} ⧉
    </button>
  )
}
