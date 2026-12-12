import type { HudStore } from '../../game/hudStore'
import type { Phase, RosterEntry } from '../../shared/core/types'
import { usePreferences } from '../settings/usePreferences'
import { AmmoCounter } from './AmmoCounter'
import { Crosshair } from './Crosshair'
import { DamageIndicators } from './DamageIndicators'
import { DeathNotice } from './DeathNotice'
import { HitMarker } from './HitMarker'
import { KillFeed } from './KillFeed'
import { MatchClock } from './MatchClock'
import { Scoreboard } from './Scoreboard'
import { Stats } from './Stats'
import { useHud } from './useHud'
import { Vitals } from './Vitals'

interface Props {
  store: HudStore
  phase: Phase
  clock: number
  killLimit: number
  roster: RosterEntry[]
  selfId: string
}

export const Hud = ({ store, phase, clock, killLimit, roster, selfId }: Props) => {
  const hud = useHud(store)
  const { showStats } = usePreferences()

  return (
    <div className="hud">
      <MatchClock phase={phase} clock={clock} roster={roster} selfId={selfId} killLimit={killLimit} />
      <KillFeed entries={hud.killFeed} roster={roster} selfId={selfId} />
      <DamageIndicators marks={hud.damage} />
      {hud.alive ? (
        <>
          <Crosshair gap={hud.spread} />
          <HitMarker hit={hud.hit} />
          <div className="hud-bottom">
            <Vitals health={hud.health} protectedFor={hud.protectedFor} />
            <AmmoCounter weapon={hud.weapon} ammo={hud.ammo} reserve={hud.reserve} reloading={hud.reloading} />
          </div>
        </>
      ) : (
        phase !== 'ended' && <DeathNotice killedBy={hud.killedBy} respawnIn={hud.respawnIn} roster={roster} selfId={selfId} />
      )}
      {hud.scoreboard && phase !== 'ended' && <Scoreboard roster={roster} selfId={selfId} />}
      {showStats && <Stats fps={hud.fps} ping={hud.ping} />}
    </div>
  )
}
