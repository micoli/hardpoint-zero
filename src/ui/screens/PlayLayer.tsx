import type { ClientGame } from '../../game/clientGame'
import type { Phase } from '../../shared/core/types'
import { ClickToPlay } from '../hud/ClickToPlay'
import { useHud } from '../hud/useHud'
import { usePreferences } from '../settings/usePreferences'
import { TouchControls } from '../touch/TouchControls'

interface Props {
  game: ClientGame
  phase: Phase
}

// What stands between the player and the game: the touch controls, or the prompt to lock the pointer.
export const PlayLayer = ({ game, phase }: Props) => {
  const { locked } = useHud(game.hud)
  const { profile } = usePreferences()
  if (phase === 'ended') return null
  if (profile === 'touch') return <TouchControls state={game.touch} />
  if (locked) return null

  return <ClickToPlay onPlay={() => game.lock()} />
}
