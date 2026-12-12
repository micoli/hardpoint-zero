export const BUTTONS = { jump: 1, crouch: 2, walk: 4, fire: 8, reload: 16, scope: 32, use: 64 } as const

export type Button = keyof typeof BUTTONS

// One step of a player's controls, sampled at the simulation rate and numbered by the player.
export interface Cmd {
  seq: number
  // Strafe right and walk forward, each in [-1, 1].
  move: [number, number]
  yaw: number
  pitch: number
  buttons: number
  // Weapon slot asked for, or -1 to keep the current one.
  slot: number
  // Host time the player was looking at when sampling, for lag compensation.
  view: number
}

export const pressed = (cmd: Cmd, button: Button) => (cmd.buttons & BUTTONS[button]) !== 0

const clamp = (value: unknown, min: number, max: number, fallback = 0) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback

const MAX_PITCH = Math.PI / 2 - 0.01

// Whatever a guest sends is coerced into a valid command before the host runs it.
export const sanitizeCmd = (raw: unknown): Cmd | null => {
  if (!raw || typeof raw !== 'object') return null
  const cmd = raw as Partial<Cmd>
  if (typeof cmd.seq !== 'number' || !Number.isInteger(cmd.seq)) return null
  const move = Array.isArray(cmd.move) ? cmd.move : [0, 0]
  return {
    seq: cmd.seq,
    move: [clamp(move[0], -1, 1), clamp(move[1], -1, 1)],
    yaw: clamp(cmd.yaw, -1e6, 1e6),
    pitch: clamp(cmd.pitch, -MAX_PITCH, MAX_PITCH),
    buttons: clamp(cmd.buttons, 0, 255) | 0,
    slot: clamp(cmd.slot, -1, 9, -1) | 0,
    view: clamp(cmd.view, 0, 1e9),
  }
}

export const clampPitch = (pitch: number) => Math.min(MAX_PITCH, Math.max(-MAX_PITCH, pitch))
