import { useI18n } from '../../i18n/language'
import type { SessionState } from '../../net/session'

interface Props {
  error: SessionState['error']
  onQuit?: () => void
}

export const ConnectionNotice = ({ error, onQuit }: Props) => {
  const { t } = useI18n()
  const message = error ? t[error] : t.connecting

  return (
    <div className="connection-notice" role="status">
      <p>{message}</p>
      {error && error !== 'hostAway' && onQuit && <button onClick={onQuit}>{t.backHome}</button>}
    </div>
  )
}
