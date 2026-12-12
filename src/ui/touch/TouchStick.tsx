import { useRef, useState, type PointerEvent } from 'react'
import type { TouchState } from '../../game/input/touchState'

const RADIUS = 56

// Appears where the thumb lands on the left of the screen and moves the player like a stick.
export const TouchStick = ({ state }: { state: TouchState }) => {
  const origin = useRef<{ id: number; x: number; y: number } | null>(null)
  const [knob, setKnob] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null)

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (origin.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    origin.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    setKnob({ x: event.clientX, y: event.clientY, dx: 0, dy: 0 })
  }

  const move = (event: PointerEvent<HTMLDivElement>) => {
    const start = origin.current
    if (!start || start.id !== event.pointerId) return
    let dx = event.clientX - start.x
    let dy = event.clientY - start.y
    const length = Math.hypot(dx, dy)
    if (length > RADIUS) {
      dx = (dx / length) * RADIUS
      dy = (dy / length) * RADIUS
    }
    state.move = [dx / RADIUS, -dy / RADIUS]
    setKnob({ x: start.x, y: start.y, dx, dy })
  }

  const up = (event: PointerEvent<HTMLDivElement>) => {
    if (origin.current?.id !== event.pointerId) return
    origin.current = null
    state.move = [0, 0]
    setKnob(null)
  }

  return (
    <div className="touch-stick" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {knob && (
        <div className="stick-base" style={{ left: knob.x, top: knob.y }}>
          <i style={{ translate: `${knob.dx}px ${knob.dy}px` }} />
        </div>
      )}
    </div>
  )
}
