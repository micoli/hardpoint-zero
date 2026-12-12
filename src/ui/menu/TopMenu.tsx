import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../../i18n/language'
import { inviteUrl } from '../common/invite'
import { KeybindingsDialog } from '../keys/KeybindingsDialog'
import { SettingsDialog } from '../settings/SettingsDialog'
import { InviteButton } from './InviteButton'
import { InviteDialog } from './InviteDialog'
import { MuteButton } from './MuteButton'
import { RejoinDialog } from './RejoinDialog'
import { RenameDialog } from './RenameDialog'

type Window = 'invite' | 'settings' | 'keys' | 'rejoin' | 'rename'

interface Props {
  code: string
  rejoin?: string
  shareable?: boolean
  name?: string
  onRename?: (name: string) => void
  onQuit?: () => void
}

export const TopMenu = ({ code, rejoin, shareable, name, onRename, onQuit }: Props) => {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [window, setWindow] = useState<Window | null>(null)
  const [copied, setCopied] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent && event.key !== 'Escape') return
      if (event instanceof PointerEvent && root.current?.contains(event.target as Node)) return
      setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  const show = (next: Window) => {
    setOpen(false)
    setWindow(next)
  }

  const invite = () => {
    show('invite')
    setCopied(false)
    navigator.clipboard?.writeText(inviteUrl(code)).then(
      () => setCopied(true),
      () => setCopied(false),
    )
  }

  const close = () => setWindow(null)

  return (
    <div className="top-menu" ref={root}>
      <button className="burger" aria-expanded={open} aria-label={t.menu} title={t.menu} onClick={() => setOpen(!open)}>
        ☰
      </button>
      {open && (
        <div className="menu-panel">
          {shareable && <InviteButton code={code} onInvite={invite} />}
          <MuteButton />
          <button onClick={() => show('settings')}>⚙️ {t.settings}</button>
          <button onClick={() => show('keys')}>⌨️ {t.keybindings}</button>
          {onRename && <button onClick={() => show('rename')}>✏️ {t.changeNickname}</button>}
          {rejoin && <button onClick={() => show('rejoin')}>🔑 {t.rejoinLink}</button>}
          <hr />
          {onQuit && <button onClick={onQuit}>{t.quit}</button>}
        </div>
      )}
      {window === 'invite' && <InviteDialog code={code} copied={copied} onClose={close} />}
      {window === 'settings' && <SettingsDialog onClose={close} />}
      {window === 'keys' && <KeybindingsDialog onClose={close} />}
      {window === 'rejoin' && rejoin && <RejoinDialog url={rejoin} onClose={close} />}
      {window === 'rename' && onRename && <RenameDialog current={name ?? ''} onRename={onRename} onClose={close} />}
    </div>
  )
}
