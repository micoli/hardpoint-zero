import { useCallback, useEffect, useRef, useState } from 'react'
import { ClientGame } from '../../game/clientGame'
import type { Session, SessionState } from '../../net/session'
import type { Settings } from '../../shared/core/settings'
import type { Team } from '../../shared/core/teams'
import type { ObjectiveView, Phase, RosterEntry, RoundView, Snapshot } from '../../shared/core/types'
import { loadPlayerSkin, savePlayerName, savePlayerSkin } from '../common/playerStorage'
import { EndScreen } from '../end/EndScreen'
import { Hud } from '../hud/Hud'
import type { MatchInfo } from '../hud/matchInfo'
import { LobbyPanel } from '../lobby/LobbyPanel'
import { TopMenu } from '../menu/TopMenu'
import { ConnectionNotice } from './ConnectionNotice'
import { PlayLayer } from './PlayLayer'

interface Meta {
  selfId: string
  host: string
  phase: Phase
  resumes: number
  settings: Settings
  clock: number
  winner: string | null
  winnerTeam: Team | null
  scores: Record<Team, number>
  round: RoundView | null
  objective: ObjectiveView | null
  roster: RosterEntry[]
}

const metaOf = ({ selfId, host, phase, resumes, settings, clock, winner, winnerTeam, scores, round, objective, roster }: Snapshot): Meta => ({ selfId, host, phase, resumes, settings, clock, winner, winnerTeam, scores, round, objective, roster })

const matchOf = ({ settings, scores, round, objective }: Meta): MatchInfo => ({ mode: settings.mode, killLimit: settings.killLimit, scores, round, objective })

interface Props {
  session: Session
  code: string
  rejoin?: string
  active: boolean
  shareable?: boolean
  onQuit?: () => void
  onFocus?: () => void
}

export const GameScreen = ({ session, code, rejoin, active, shareable, onQuit, onFocus }: Props) => {
  const viewport = useRef<HTMLDivElement>(null)
  const [game, setGame] = useState<ClientGame | null>(null)
  const [meta, setMeta] = useState<Meta | null>(null)
  const [pausing, setPausing] = useState<number | null>(null)
  const [error, setError] = useState<SessionState['error']>(null)

  useEffect(() => {
    const created = new ClientGame(viewport.current!, session)
    setGame(created)
    return () => created.dispose()
  }, [session])

  // Snapshots come sixty times a second; React only hears of what the interface shows.
  useEffect(() => {
    let shown = ''
    return session.subscribe(({ snapshot, error: next }) => {
      setError(next)
      if (!snapshot) return
      const fresh = metaOf(snapshot)
      const serialized = JSON.stringify(fresh)
      if (serialized === shown) return
      shown = serialized
      setMeta(fresh)
    })
  }, [session])

  useEffect(() => game?.setActive(active), [game, active])

  const seated = meta !== null
  useEffect(() => {
    const saved = loadPlayerSkin()
    if (seated && saved) session.act({ kind: 'skin', skin: saved })
  }, [seated, session])

  const phase = meta?.phase
  const resumes = meta?.resumes ?? 0
  const paused = pausing !== null && phase === 'playing'
  const pause = useCallback(() => setPausing(resumes), [resumes])
  const unpause = useCallback(() => setPausing(null), [])
  const resume = () => {
    session.controls?.resume()
    game?.lock()
  }

  // The host resuming closes the pause menus of everyone else.
  useEffect(() => {
    if (phase !== 'playing' || (pausing !== null && resumes !== pausing)) setPausing(null)
  }, [phase, resumes, pausing])

  useEffect(() => {
    if (!paused) return
    const onKey = (event: KeyboardEvent) => event.code === 'Escape' && game?.lock()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [paused, game])

  const self = meta?.roster.find((player) => player.id === meta.selfId)
  const rename = (name: string) => {
    savePlayerName(name)
    session.act({ kind: 'rename', name })
  }

  const pickSkin = (skin: string) => {
    savePlayerSkin(skin)
    session.act({ kind: 'skin', skin })
  }

  return (
    <div className={`screen${active ? ' active' : ''}`} onPointerDown={onFocus}>
      <div className="viewport" ref={viewport} />
      {game && meta && (
        <>
          <Hud store={game.hud} phase={meta.phase} clock={meta.clock} match={matchOf(meta)} roster={meta.roster} selfId={meta.selfId} />
          <PlayLayer game={game} phase={meta.phase} paused={paused} onPause={pause} onResume={unpause} />
          {paused && <LobbyPanel roster={meta.roster} selfId={meta.selfId} host={meta.host} settings={meta.settings} controls={session.controls} onResume={resume} />}
          {meta.phase === 'lobby' && <LobbyPanel roster={meta.roster} selfId={meta.selfId} host={meta.host} settings={meta.settings} controls={session.controls} onSkin={pickSkin} />}
          {meta.phase === 'ended' && <EndScreen roster={meta.roster} selfId={meta.selfId} winner={meta.winner} winnerTeam={meta.winnerTeam} scores={meta.settings.mode === 'deathmatch' ? undefined : meta.scores} controls={session.controls} />}
        </>
      )}
      <TopMenu code={code} rejoin={rejoin} shareable={shareable} name={self?.name} onRename={meta ? rename : undefined} onQuit={onQuit} />
      {(!meta || error) && <ConnectionNotice error={error} onQuit={onQuit} />}
    </div>
  )
}
