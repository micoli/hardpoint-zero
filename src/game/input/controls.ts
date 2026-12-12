import { BUTTONS } from '../../shared/core/cmd'
import { getPreferences } from '../preferences'
import { getBindings } from './bindingStore'
import { commandOf, type Command } from './keybindings'
import { LookFilter, RADIANS_PER_PIXEL, RADIANS_PER_TOUCH_PIXEL } from './lookFilter'
import type { TouchState } from './touchState'

export interface InputFrame {
  move: [number, number]
  buttons: number
  // Slot asked for this frame, or -1.
  slot: number
  // Weapons to step through, forwards or backwards.
  cycle: number
  // Turn asked for, in radians: right and up.
  turn: [number, number]
  scoreboard: boolean
  // The buy menu was asked for since the last frame.
  buy: boolean
}

const SLOT_COMMANDS: Command[] = ['primary', 'secondary', 'knife', 'frag', 'flash', 'smoke']

const inDialog = () => document.querySelector('dialog[open]') !== null

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

// Keyboard, mouse or trackpad with the pointer locked on the game, and the touch controls.
export class Controls {
  locked = false
  // Playing without the pointer locked, where the page may not lock it: the cursor stays visible and moving it turns the view.
  private free = false
  private readonly held = new Set<Command>()
  // Presses since the last sample, so a press released within one frame still counts.
  private readonly tapped = new Set<Command>()
  private readonly toggled = { crouch: false, walk: false, scope: false }
  private dx = 0
  private dy = 0
  private slot = -1
  private cycle = 0
  private readonly filter = new LookFilter()
  private readonly cleanup: (() => void)[] = []

  constructor(
    private readonly element: HTMLElement,
    private readonly touch: TouchState,
    private readonly onLockChange: (locked: boolean) => void,
  ) {
    this.on(window, 'keydown', (event: KeyboardEvent) => {
      if (isTyping(event.target)) return
      if (event.code === 'Escape' && this.free) return this.setFree(false)
      if (this.free && inDialog()) return
      const command = commandOf(getBindings(), event.code)
      if (!command) return
      if (this.locked || command === 'scoreboard') event.preventDefault()
      if (!event.repeat) this.press(command)
    })
    this.on(window, 'keyup', (event: KeyboardEvent) => {
      const command = commandOf(getBindings(), event.code)
      if (command) this.release(command)
    })
    this.on(window, 'mousedown', (event: MouseEvent) => {
      if (!this.locked) return
      // Without the lock, only clicks on the game itself are shots.
      if (this.free && event.target !== element) return
      const command = commandOf(getBindings(), `Mouse${event.button}`)
      if (command) this.press(command)
    })
    this.on(window, 'mouseup', (event: MouseEvent) => {
      const command = commandOf(getBindings(), `Mouse${event.button}`)
      if (command) this.release(command)
    })
    this.on(window, 'wheel', (event: WheelEvent) => {
      if (!this.locked || event.deltaY === 0) return
      const command = commandOf(getBindings(), event.deltaY < 0 ? 'WheelUp' : 'WheelDown')
      if (command) this.press(command, true)
    })
    this.on(window, 'mousemove', (event: MouseEvent) => {
      if (!this.locked) return
      this.dx += event.movementX
      this.dy += event.movementY
    })
    this.on(element, 'contextmenu', (event: Event) => event.preventDefault())
    this.on(window, 'blur', () => this.held.clear())
    this.on(document, 'pointerlockerror', () => this.setFree(true))
    this.on(document, 'pointerlockchange', () => {
      this.free = false
      this.locked = document.pointerLockElement === element
      if (!this.locked) this.held.clear()
      this.filter.reset()
      this.onLockChange(this.locked)
    })
  }

  lock(): void {
    if (getPreferences().profile === 'touch') return
    // Raw input skips the system's acceleration where the browser offers it.
    const request = this.element.requestPointerLock as (options?: { unadjustedMovement?: boolean }) => Promise<void> | void
    const raw = getPreferences().profile === 'mouse'
    const attempt = (options?: { unadjustedMovement?: boolean }) => Promise.resolve().then(() => request.call(this.element, options))
    void attempt(raw ? { unadjustedMovement: true } : undefined)
      .catch(() => attempt())
      .catch(() => this.setFree(true))
  }

  unlock(): void {
    if (this.free) this.setFree(false)
    if (document.pointerLockElement === this.element) document.exitPointerLock()
  }

  private setFree(free: boolean): void {
    if (this.free === free) return
    this.free = free
    this.locked = free
    if (!free) this.held.clear()
    this.filter.reset()
    this.onLockChange(free)
  }

  sample(dt: number): InputFrame {
    const preferences = getPreferences()
    const { profile } = preferences
    const touch = this.touch
    const axis = (plus: Command, minus: Command) => (this.held.has(plus) ? 1 : 0) - (this.held.has(minus) ? 1 : 0)
    const keyboardMove: [number, number] = [axis('right', 'left'), axis('forward', 'back')]
    // A keyboard works with every profile, a touch screen with a keyboard attached included.
    const move: [number, number] = touch.move[0] || touch.move[1] ? [...touch.move] : keyboardMove

    const modes = preferences.holdModes[profile]
    const crouch = touch.crouch || (modes.crouch === 'toggle' ? this.toggled.crouch : this.held.has('crouch'))
    const walk = touch.walk || (modes.walk === 'toggle' ? this.toggled.walk : this.held.has('walk'))
    const down = (command: Command) => this.held.has(command) || this.tapped.has(command)
    let buttons = 0
    if (down('jump') || touch.jump || touch.taps.jump) buttons |= BUTTONS.jump
    if (crouch) buttons |= BUTTONS.crouch
    if (walk) buttons |= BUTTONS.walk
    if (down('fire') || touch.fire || touch.taps.fire) buttons |= BUTTONS.fire
    const scope = touch.scope || (modes.scope === 'toggle' ? this.toggled.scope : this.held.has('scope'))
    if (scope) buttons |= BUTTONS.scope
    if (down('reload') || touch.reload) buttons |= BUTTONS.reload
    if (this.held.has('use') || touch.use) buttons |= BUTTONS.use
    touch.reload = false
    touch.taps = { fire: false, jump: false }
    const buy = this.tapped.has('buy') || touch.buy
    touch.buy = false
    this.tapped.clear()

    const slot = this.slot
    const cycle = this.cycle + (touch.switchWeapon ? 1 : 0)
    touch.switchWeapon = false
    this.slot = -1
    this.cycle = 0

    const sensitivity = preferences.sensitivity[profile]
    const invert = preferences.invertY ? -1 : 1
    let turn: [number, number]
    if (profile === 'touch') {
      turn = [touch.lookX * RADIANS_PER_TOUCH_PIXEL * sensitivity, -touch.lookY * RADIANS_PER_TOUCH_PIXEL * sensitivity * invert]
      touch.lookX = 0
      touch.lookY = 0
    } else {
      this.filter.configure(profile === 'trackpad' ? preferences.smoothing : 0, profile === 'trackpad' ? preferences.acceleration : 0)
      const [x, y] = this.filter.apply(this.dx, this.dy, dt)
      turn = [x * RADIANS_PER_PIXEL * sensitivity, -y * RADIANS_PER_PIXEL * sensitivity * invert]
    }
    this.dx = 0
    this.dy = 0
    return { move, buttons, slot, cycle, turn, scoreboard: this.held.has('scoreboard') || touch.scoreboard, buy }
  }

  dispose(): void {
    this.unlock()
    this.cleanup.forEach((remove) => remove())
  }

  private press(command: Command, momentary = false): void {
    const slot = SLOT_COMMANDS.indexOf(command)
    if (slot >= 0) this.slot = slot
    else if (command === 'next') this.cycle += 1
    else if (command === 'previous') this.cycle -= 1
    else if (command === 'crouch' || command === 'walk' || command === 'scope') this.toggled[command] = !this.toggled[command]
    if (momentary) return
    this.held.add(command)
    this.tapped.add(command)
  }

  private release(command: Command): void {
    this.held.delete(command)
  }

  private on<E extends Event>(target: EventTarget, type: string, listener: (event: E) => void): void {
    target.addEventListener(type, listener as EventListener, { passive: false })
    this.cleanup.push(() => target.removeEventListener(type, listener as EventListener))
  }
}

// The slot to take for this frame, or -1; cycling skips the slots with nothing in them.
export const chooseSlot = (frame: Pick<InputFrame, 'slot' | 'cycle'>, current: number, owned: readonly boolean[]): number => {
  if (frame.slot >= 0) return frame.slot
  if (frame.cycle === 0) return -1
  const step = Math.sign(frame.cycle)
  const count = owned.length
  let slot = current
  for (let moved = 0; moved < Math.abs(frame.cycle); moved++) {
    for (let tries = 0; tries < count; tries++) {
      slot = (((slot + step) % count) + count) % count
      if (owned[slot]) break
    }
  }
  return slot
}
