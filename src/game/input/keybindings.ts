import type { InputProfile } from './profiles'

export const COMMANDS = ['forward', 'back', 'left', 'right', 'jump', 'crouch', 'walk', 'fire', 'reload', 'primary', 'secondary', 'knife', 'frag', 'flash', 'smoke', 'next', 'previous', 'scope', 'buy', 'use', 'scoreboard'] as const

export type Command = (typeof COMMANDS)[number]

export const SLOTS = 2

// Each command takes up to two codes: keys as KeyboardEvent.code, mouse buttons as Mouse0…, the wheel as WheelUp/WheelDown.
export type Bindings = Record<Command, string[]>

const MOUSE: Bindings = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  jump: ['Space', ''],
  crouch: ['KeyC', ''],
  walk: ['ShiftLeft', ''],
  fire: ['Mouse0', 'KeyJ'],
  reload: ['KeyR', ''],
  primary: ['Digit1', ''],
  secondary: ['Digit2', ''],
  knife: ['Digit3', ''],
  frag: ['Digit4', ''],
  flash: ['Digit5', ''],
  smoke: ['Digit6', ''],
  next: ['WheelDown', 'KeyE'],
  previous: ['WheelUp', 'KeyQ'],
  scope: ['Mouse2', 'KeyK'],
  buy: ['KeyB', ''],
  use: ['KeyF', ''],
  scoreboard: ['Tab', ''],
}

// Scrolling a trackpad is too easy to set off by accident to change weapons.
const TRACKPAD: Bindings = { ...MOUSE, next: ['KeyE', ''], previous: ['KeyQ', ''] }

export const DEFAULT_BINDINGS: Record<InputProfile, Bindings> = { mouse: MOUSE, trackpad: TRACKPAD, touch: MOUSE }

// Escape always frees the pointer and closes windows, so it cannot be bound.
export const RESERVED_KEYS = ['Escape']

const slotsOf = (value: unknown, fallback: string[]): string[] => {
  if (!Array.isArray(value)) return fallback
  const codes = value.map((code) => (typeof code === 'string' && !RESERVED_KEYS.includes(code) ? code : ''))
  return Array.from({ length: SLOTS }, (_, slot) => codes[slot] ?? '')
}

// Anything unreadable falls back to the defaults, command by command.
export const parseBindings = (json: string | null, defaults: Bindings): Bindings => {
  let saved: Partial<Record<Command, unknown>> = {}
  try {
    const parsed = json ? JSON.parse(json) : {}
    if (parsed && typeof parsed === 'object') saved = parsed
  } catch {
    saved = {}
  }
  return Object.fromEntries(COMMANDS.map((command) => [command, slotsOf(saved[command], defaults[command])])) as Bindings
}

// A code does one thing only: binding it takes it away from any other slot.
export const bind = (bindings: Bindings, command: Command, slot: number, code: string): Bindings => {
  if (RESERVED_KEYS.includes(code)) return bindings
  const cleared = Object.fromEntries(
    COMMANDS.map((other) => [other, bindings[other].map((bound) => (code && bound === code ? '' : bound))]),
  ) as Bindings
  cleared[command] = cleared[command].map((bound, index) => (index === slot ? code : bound))
  return cleared
}

export const commandOf = (bindings: Bindings, code: string): Command | undefined => {
  if (!code) return undefined
  return COMMANDS.find((command) => bindings[command].includes(code))
}

const SYMBOLS: Record<string, string> = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
}

export const isPointerCode = (code: string) => /^(Mouse\d|Wheel(Up|Down))$/.test(code)

// The layout map turns a physical code into the character printed on the user's own keyboard.
export const keyLabel = (code: string, layout?: ReadonlyMap<string, string>): string => {
  const printed = layout?.get(code)
  if (printed) return printed.toUpperCase()
  if (SYMBOLS[code]) return SYMBOLS[code]
  return code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ').replace(/(Left|Right)$/, ' $1')
}
