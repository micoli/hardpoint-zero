import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../../i18n/language'

interface Props {
  url: string
  onClose: () => void
}

export const RejoinDialog = ({ url, onClose }: Props) => {
  const { t } = useI18n()
  const ref = useRef<HTMLDialogElement>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal()
  }, [])

  const copy = () =>
    navigator.clipboard?.writeText(url).then(
      () => setCopied(true),
      () => setCopied(false),
    )

  return (
    <dialog
      ref={ref}
      className="invite-dialog"
      aria-label={t.rejoinLink}
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div>
        <QRCodeSVG className="invite-qr" value={url} level="M" size={256} marginSize={2} />
        <p className="rejoin-warning">{t.rejoinWarning}</p>
        {copied && <p role="status">{t.linkCopied}</p>}
        <button onClick={copy}>{t.copyLink}</button>
        <button onClick={onClose}>{t.close}</button>
      </div>
    </dialog>
  )
}
