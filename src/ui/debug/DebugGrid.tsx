import { useEffect, useState } from 'react'
import { GuestSession } from '../../net/guestSession'
import { HostSession } from '../../net/hostSession'
import { LocalHub } from '../../net/localHub'
import type { Session } from '../../net/session'
import { GameScreen } from '../screens/GameScreen'

const createGame = (count: number) => {
  const hub = new LocalHub()
  const host = new HostSession(hub.connect('host'), { name: 'P1', token: 'host-token' })
  const guests = Array.from({ length: count - 1 }, (_, i) => new GuestSession(hub.connect(`guest-${i}`), { name: `P${i + 2}`, token: `token-${i}` }))
  return [host, ...guests] as Session[]
}

// Several players side by side in one tab, linked without a network; digits pick who gets the keyboard.
export const DebugGrid = ({ count }: { count: number }) => {
  const [sessions, setSessions] = useState<Session[]>([])
  const [active, setActive] = useState(0)

  useEffect(() => {
    const next = createGame(count)
    setSessions(next)
    return () => next.forEach((session) => session.leave())
  }, [count])

  useEffect(() => {
    const select = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || document.pointerLockElement) return
      const index = Number(event.code.replace(/^(Digit|Numpad)/, '')) - 1
      if (index >= 0 && index < count) setActive(index)
    }
    window.addEventListener('keydown', select)
    return () => window.removeEventListener('keydown', select)
  }, [count])

  return (
    <main className="debug">
      <div className="grid">
        {sessions.map((session, index) => (
          <GameScreen key={index} session={session} code="DEBUG" active={index === active} onFocus={() => setActive(index)} />
        ))}
      </div>
    </main>
  )
}
