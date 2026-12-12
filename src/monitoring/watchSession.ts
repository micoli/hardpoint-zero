import * as Sentry from '@sentry/react'
import type { GameSession } from '../net/gameSession'
import type { Phase } from '../shared/core/types'

const device = () => (matchMedia('(pointer: coarse)').matches ? 'touch' : 'desktop')

// Usage records of one game from this device: only the host, or its successor, reports matches.
export const watchSession = (session: GameSession, hosted: boolean): (() => void) => {
  const kind = device()
  let phase: Phase | null = null
  let players = 0
  Sentry.setTags({ role: hosted ? 'host' : 'guest', device: kind })
  if (hosted) Sentry.logger.info('game.hosted', { device: kind })

  const unsubscribe = session.subscribe(({ snapshot }) => {
    if (!snapshot || snapshot.phase === phase) return
    const previous = phase
    phase = snapshot.phase
    players = snapshot.roster.filter((player) => player.connected).length
    if (!session.hosting || previous === null) return
    const attributes = { map: snapshot.settings.map, mode: 'deathmatch', players, device: kind }
    if (phase === 'playing') Sentry.logger.info('match.started', attributes)
    if (phase === 'ended') Sentry.logger.info('match.ended', attributes)
  })

  return () => {
    unsubscribe()
    if (session.hosting && phase === 'playing') Sentry.logger.info('match.abandoned', { players, device: kind })
  }
}
