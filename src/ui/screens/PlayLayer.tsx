import { useEffect, useRef } from 'react'
import type { ClientGame } from '../../game/clientGame'
import type { Phase } from '../../shared/core/types'
import { BuyMenu } from '../buy/BuyMenu'
import { ClickToPlay } from '../hud/ClickToPlay'
import { useHud } from '../hud/useHud'
import { usePreferences } from '../settings/usePreferences'
import { TouchControls } from '../touch/TouchControls'

interface Props {
  game: ClientGame
  phase: Phase
  paused: boolean
  onPause: () => void
  onResume: () => void
}

// What stands between the player and the game: the touch controls, or the prompt to lock the pointer.
export const PlayLayer = ({ game, phase, paused, onPause, onResume }: Props) => {
  const hud = useHud(game.hud)
  const { locked } = hud
  const { profile } = usePreferences()
  const wasLocked = useRef(false)

  // Losing the lock while playing (Escape) opens the pause menu, unless a menu or a dialog took the pointer on purpose.
  useEffect(() => {
    const lost = wasLocked.current && !locked
    wasLocked.current = locked
    if (locked) return onResume()
    if (lost && phase === 'playing' && !hud.buying && !document.querySelector('dialog[open]')) onPause()
  }, [locked, phase, hud.buying, onPause, onResume])

  if (phase === 'ended') return null
  const menu = hud.buying && (
    <BuyMenu money={hud.money} economy={hud.economy} defusable={hud.canDefuse} loadout={hud.loadout} armor={hud.armor} helmet={hud.helmet} onBuy={(item) => game.buy(item)} onClose={() => game.closeBuying()} />
  )
  if (profile === 'touch') return <>{menu || <TouchControls state={game.touch} />}</>
  if (hud.buying) return menu
  if (locked || paused) return null

  return <ClickToPlay onPlay={() => game.lock()} />
}
