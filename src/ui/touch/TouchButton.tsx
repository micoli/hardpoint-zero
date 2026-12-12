import { useRef, type PointerEvent } from 'react'
import type { TouchState } from '../../game/input/touchState'

type Held = 'fire' | 'jump' | 'scoreboard' | 'use'
type Pulse = 'reload' | 'switchWeapon' | 'buy'
type Toggle = 'crouch' | 'walk' | 'scope'

interface Props {
  state: TouchState
  label: string
  className: string
  held?: Held
  pulse?: Pulse
  toggle?: Toggle
  // The fire button also turns the view when the finger slides on it.
  aims?: boolean
}

export const TouchButton = ({ state, label, className, held, pulse, toggle, aims = false }: Props) => {
  const last = useRef<{ id: number; x: number; y: number } | null>(null)

  const down = (event: PointerEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    last.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    if (held) state[held] = true
    if (held === 'fire' || held === 'jump') state.taps[held] = true
    if (pulse) state[pulse] = true
    if (toggle) {
      state[toggle] = !state[toggle]
      event.currentTarget.setAttribute('aria-pressed', String(state[toggle]))
    }
  }

  const move = (event: PointerEvent<HTMLButtonElement>) => {
    if (!aims || last.current?.id !== event.pointerId) return
    state.lookX += event.clientX - last.current.x
    state.lookY += event.clientY - last.current.y
    last.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
  }

  const up = () => {
    last.current = null
    if (held) state[held] = false
  }

  return (
    <button className={`touch-button ${className}`} aria-pressed={toggle ? state[toggle] : undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {label}
    </button>
  )
}
