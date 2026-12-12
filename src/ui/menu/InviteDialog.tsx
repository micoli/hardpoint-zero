import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useRef } from 'react'
import { useI18n } from '../../i18n/language'
import { inviteUrl } from '../common/invite'

interface Props {
  code: string
  copied: boolean
  onClose: () => void
}

export const InviteDialog = ({ code, copied, onClose }: Props) => {
  const { t } = useI18n()
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      className="invite-dialog"
      aria-label={t.invite}
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div>
        <QRCodeSVG className="invite-qr" value={inviteUrl(code)} level="M" size={256} marginSize={2} />
        <strong className="invite-code">{code}</strong>
        {copied && <p role="status">{t.linkCopied}</p>}
        <button onClick={onClose}>{t.close}</button>
      </div>
    </dialog>
  )
}
