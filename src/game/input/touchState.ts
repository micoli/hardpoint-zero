// Written by the on-screen controls, read by the game each frame.
export interface TouchState {
  move: [number, number]
  lookX: number
  lookY: number
  fire: boolean
  jump: boolean
  crouch: boolean
  walk: boolean
  reload: boolean
  switchWeapon: boolean
  scope: boolean
  buy: boolean
  use: boolean
  scoreboard: boolean
  // Set on press and cleared when read, so a tap shorter than a frame still counts.
  taps: { fire: boolean; jump: boolean }
}

export const createTouchState = (): TouchState => ({
  move: [0, 0],
  lookX: 0,
  lookY: 0,
  fire: false,
  jump: false,
  crouch: false,
  walk: false,
  reload: false,
  switchWeapon: false,
  scope: false,
  buy: false,
  use: false,
  scoreboard: false,
  taps: { fire: false, jump: false },
})
