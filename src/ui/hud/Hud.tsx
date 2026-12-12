import type { HudStore } from '../../game/hudStore'
import type { Phase, RosterEntry } from '../../shared/core/types'
import { usePreferences } from '../settings/usePreferences'
import { AmmoCounter } from './AmmoCounter'
import { Armor } from './Armor'
import { FlashOverlay } from './FlashOverlay'
import { GrenadeSlots } from './GrenadeSlots'
import { Money } from './Money'
import { ScopeOverlay } from './ScopeOverlay'
import { Crosshair } from './Crosshair'
import { DamageIndicators } from './DamageIndicators'
import { DeathNotice } from './DeathNotice'
import { HitMarker } from './HitMarker'
import { KillFeed } from './KillFeed'
import { MatchClock } from './MatchClock'
import type { MatchInfo } from './matchInfo'
import { ObjectiveBanner } from './ObjectiveBanner'
import { RoundResult } from './RoundResult'
import { Scoreboard } from './Scoreboard'
import { Stats } from './Stats'
import { useHud } from './useHud'
import { Vitals } from './Vitals'

interface Props {
  store: HudStore
  phase: Phase
  clock: number
  match: MatchInfo
  roster: RosterEntry[]
  selfId: string
}

export const Hud = ({ store, phase, clock, match, roster, selfId }: Props) => {
  const hud = useHud(store)
  const { showStats } = usePreferences()

  return (
    <div className="hud">
      <MatchClock phase={phase} clock={clock} roster={roster} selfId={selfId} match={match} />
      <ObjectiveBanner objective={match.objective} carrying={hud.carrying} hint={hud.hint} progress={hud.progress} team={hud.team} leading={match.objective?.kind === 'hostage' && match.objective.hostages.some((hostage) => hostage.leader === selfId)} />
      <RoundResult round={match.round} />
      <FlashOverlay seconds={hud.blind} />
      <KillFeed entries={hud.killFeed} roster={roster} selfId={selfId} />
      <DamageIndicators marks={hud.damage} />
      {hud.alive ? (
        <>
          {hud.scoped ? <ScopeOverlay /> : <Crosshair gap={hud.spread} />}
          <HitMarker hit={hud.hit} />
          <div className="hud-bottom">
            <div className="hud-left">
              <Vitals health={hud.health} protectedFor={hud.protectedFor} />
              <Armor armor={hud.armor} helmet={hud.helmet} />
              {hud.economy && <Money amount={hud.money} />}
            </div>
            <GrenadeSlots loadout={hud.loadout} slot={hud.slot} />
            <AmmoCounter weapon={hud.weapon} ammo={hud.ammo} reserve={hud.reserve} reloading={hud.reloading} />
          </div>
        </>
      ) : (
        phase !== 'ended' && <DeathNotice killedBy={hud.killedBy} respawnIn={hud.respawnIn} roster={roster} selfId={selfId} waitsForRound={hud.roundBased} />
      )}
      {hud.scoreboard && phase !== 'ended' && <Scoreboard roster={roster} selfId={selfId} scores={match.mode === 'deathmatch' ? undefined : match.scores} />}
      {showStats && <Stats fps={hud.fps} ping={hud.ping} />}
    </div>
  )
}
