import { useRef, type PointerEvent } from 'react'
import type { TouchState } from '../../game/input/touchState'

// The right of the screen turns the view as a finger slides over it.
export const TouchLook = ({ state }: { state: TouchState }) => {
  const last = useRef(new Map<number, { x: number; y: number }>())

  const down = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    last.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
  }

  const move = (event: PointerEvent<HTMLDivElement>) => {
    const previous = last.current.get(event.pointerId)
    if (!previous) return
    state.lookX += event.clientX - previous.x
    state.lookY += event.clientY - previous.y
    last.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
  }

  const up = (event: PointerEvent<HTMLDivElement>) => void last.current.delete(event.pointerId)

  return <div className="touch-look" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
}
