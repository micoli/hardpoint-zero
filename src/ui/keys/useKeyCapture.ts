import { useEffect, useState } from 'react'
import { setBindings } from '../../game/input/bindingStore'
import { bind, type Command } from '../../game/input/keybindings'
import { useBindings } from './useBindings'

const CLEAR_KEYS = ['Backspace', 'Delete']

export interface CaptureTarget {
  command: Command
  slot: number
}

export const useKeyCapture = () => {
  const bindings = useBindings()
  const [target, setTarget] = useState<CaptureTarget | null>(null)

  // Captured before the game sees it, so that choosing a key does not also move or fire.
  useEffect(() => {
    if (!target) return
    const choose = (code: string) => {
      setTarget(null)
      setBindings(bind(bindings, target.command, target.slot, code))
    }
    const key = (event: KeyboardEvent) => {
      event.preventDefault()
      event.stopPropagation()
      if (event.code === 'Escape') return setTarget(null)
      choose(CLEAR_KEYS.includes(event.code) ? '' : event.code)
    }
    const button = (event: MouseEvent) => {
      event.preventDefault()
      event.stopPropagation()
      choose(`Mouse${event.button}`)
    }
    const wheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return
      event.preventDefault()
      choose(event.deltaY < 0 ? 'WheelUp' : 'WheelDown')
    }
    const block = (event: Event) => event.preventDefault()
    window.addEventListener('keydown', key, true)
    window.addEventListener('mousedown', button, true)
    window.addEventListener('wheel', wheel, { capture: true, passive: false })
    window.addEventListener('contextmenu', block, true)
    return () => {
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('mousedown', button, true)
      window.removeEventListener('wheel', wheel, true)
      window.removeEventListener('contextmenu', block, true)
    }
  }, [target, bindings])

  return { bindings, target, listen: setTarget }
}
