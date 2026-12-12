import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useI18n } from '../../i18n/language'
import { NAME_LENGTH } from '../../shared/core/config'

interface Props {
  current: string
  onRename: (name: string) => void
  onClose: () => void
}

export const RenameDialog = ({ current, onRename, onClose }: Props) => {
  const { t } = useI18n()
  const ref = useRef<HTMLDialogElement>(null)
  const [name, setName] = useState(current)

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal()
  }, [])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (trimmed) onRename(trimmed)
    onClose()
  }

  return (
    <dialog
      ref={ref}
      className="invite-dialog"
      aria-label={t.changeNickname}
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <form onSubmit={submit}>
        <input
          type="text"
          autoFocus
          aria-label={t.nickname}
          placeholder={t.nickname}
          value={name}
          maxLength={NAME_LENGTH}
          onChange={(event) => setName(event.target.value)}
        />
        <button type="submit" className="primary">
          {t.save}
        </button>
        <button type="button" onClick={onClose}>
          {t.close}
        </button>
      </form>
    </dialog>
  )
}
