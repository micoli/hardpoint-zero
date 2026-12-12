import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../../i18n/language'
import type { Session } from '../../net/session'

// Finding a peer through the signaling relays can take a few seconds; offering to resume too early could start a second host.
export const HOST_SEARCH_MS = 8000

interface Props {
  session: Session
  onResume: () => void
  onDiscard: () => void
  searchMs?: number
}

export const ResumePrompt = ({ session, onResume, onDiscard, searchMs = HOST_SEARCH_MS }: Props) => {
  const { t } = useI18n()
  const [searched, setSearched] = useState(false)
  const discard = useRef(onDiscard)
  discard.current = onDiscard

  useEffect(() => {
    const timer = setTimeout(() => setSearched(true), searchMs)
    const unsubscribe = session.subscribe(({ snapshot }) => {
      if (!snapshot) return
      clearTimeout(timer)
      discard.current()
    })
    return () => {
      clearTimeout(timer)
      unsubscribe()
    }
  }, [session, searchMs])

  if (!searched) return null
  return (
    <div className="notice resume">
      <p>{t.resumePrompt}</p>
      <button type="button" onClick={onResume}>
        {t.resumeGame}
      </button>
    </div>
  )
}
