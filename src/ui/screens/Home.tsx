import { useState, type FormEvent } from 'react'
import { useI18n } from '../../i18n/language'
import { NAME_LENGTH } from '../../shared/core/config'
import { CODE_LENGTH, invitedCode } from '../common/invite'
import { loadPlayerName, savePlayerName } from '../common/playerStorage'
import { isLocalHost } from '../debug/isLocalHost'
import { LanguageSwitch } from '../menu/LanguageSwitch'
import { SettingsDialog } from '../settings/SettingsDialog'

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

const createCode = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(CODE_LENGTH)))
    .map((byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length])
    .join('')

interface Props {
  onCreate: (name: string, code: string) => void
  onJoin: (name: string, code: string) => void
}

export const Home = ({ onCreate, onJoin }: Props) => {
  const { t } = useI18n()
  const [name, setName] = useState(loadPlayerName)
  const [code, setCode] = useState(() => invitedCode() ?? '')
  const [configuring, setConfiguring] = useState(false)
  const playerName = name.trim() || loadPlayerName()

  const rename = (value: string) => {
    setName(value)
    savePlayerName(value)
  }

  const join = (event: FormEvent) => {
    event.preventDefault()
    if (code.length !== CODE_LENGTH) return
    onJoin(playerName, code)
  }

  return (
    <main className="home">
      <LanguageSwitch />
      <header className="hero">
        <h1>
          Hardpoint <span>Zero</span>
        </h1>
        <p>{t.tagline}</p>
      </header>
      <input type="text" aria-label={t.nickname} placeholder={t.nickname} value={name} maxLength={NAME_LENGTH} onChange={(e) => rename(e.target.value)} />
      <button className="primary" onClick={() => onCreate(playerName, createCode())}>
        {t.createGame}
      </button>
      <span>{t.or}</span>
      <form onSubmit={join}>
        <input
          type="text"
          aria-label={t.gameCode}
          placeholder={t.code}
          autoComplete="off"
          value={code}
          maxLength={CODE_LENGTH}
          onChange={(e) => setCode(e.target.value.trim().toUpperCase())}
        />
        <button disabled={code.length !== CODE_LENGTH}>{t.join}</button>
      </form>
      <button onClick={() => setConfiguring(true)}>⚙️ {t.settings}</button>
      {configuring && <SettingsDialog onClose={() => setConfiguring(false)} />}
      {isLocalHost(location.hostname) && <a href="?debug=2">{t.debugMode}</a>}
    </main>
  )
}
