import type { PlayerView } from '../shared/core/types'
import { distance, lerp, lerpAngle, lerpVec } from '../shared/core/vec'

interface Frame {
  time: number
  players: Map<string, PlayerView>
}

const KEPT_SECONDS = 1
// Farther than this between two snapshots is a respawn, not a run.
const TELEPORT_DISTANCE = 3

const blend = (a: PlayerView, b: PlayerView, t: number): PlayerView => {
  if (distance(a.pos, b.pos) > TELEPORT_DISTANCE) return t < 0.5 ? a : b
  return {
    ...(t < 0.5 ? a : b),
    pos: lerpVec(a.pos, b.pos, t),
    yaw: lerpAngle(a.yaw, b.yaw, t),
    pitch: lerp(a.pitch, b.pitch, t),
    speed: lerp(a.speed, b.speed, t),
  }
}

// Other players are drawn a little in the past, between the two snapshots around that moment.
export class Interpolator {
  private frames: Frame[] = []

  push(time: number, players: readonly PlayerView[]): void {
    const last = this.frames[this.frames.length - 1]
    if (last && time <= last.time) return
    this.frames.push({ time, players: new Map(players.map((player) => [player.id, player])) })
    while (this.frames.length > 2 && this.frames[0]!.time < time - KEPT_SECONDS) this.frames.shift()
  }

  sample(time: number): PlayerView[] {
    const after = this.frames.findIndex((frame) => frame.time >= time)
    if (after === -1) return [...(this.frames[this.frames.length - 1]?.players.values() ?? [])]
    if (after === 0) return [...this.frames[0]!.players.values()]
    const a = this.frames[after - 1]!
    const b = this.frames[after]!
    const t = (time - a.time) / (b.time - a.time)
    // Only those in the later frame are drawn: whoever died in between is gone.
    return [...b.players.values()].map((player) => {
      const from = a.players.get(player.id)
      return from ? blend(from, player, t) : player
    })
  }

  clear(): void {
    this.frames = []
  }
}
