import type { Cmd } from '../shared/core/cmd'
import type { GameMap } from '../shared/map/map'
import { simulate, type PlayerSim } from '../shared/core/player'
import type { Shot } from '../shared/core/weapons'
import type { Vec3 } from '../shared/core/vec'

export interface Correction {
  // How far the predicted eye jumped when the host's word came in.
  offset: Vec3
}

// Runs the player's own commands at once, then replays those the host has not run yet on top of each snapshot.
export class Predictor {
  sim: PlayerSim | null = null
  private pending: Cmd[] = []

  constructor(
    private readonly map: GameMap,
    private readonly seed: number,
  ) {}

  // Commands are kept even while dead: the host acknowledges them all the same.
  push(cmd: Cmd): Shot[] {
    this.pending.push(cmd)
    if (!this.sim) return []
    const result = simulate(this.sim, cmd, this.map, this.seed)
    this.sim = result.sim
    return result.shots
  }

  reconcile(confirmed: PlayerSim | null, ack: number): Correction {
    this.pending = this.pending.filter((cmd) => cmd.seq > ack)
    const before = this.sim?.body.pos
    if (!confirmed) {
      this.sim = null
      return { offset: [0, 0, 0] }
    }
    let sim = confirmed
    for (const cmd of this.pending) sim = simulate(sim, cmd, this.map, this.seed).sim
    this.sim = sim
    if (!before) return { offset: [0, 0, 0] }
    const after = sim.body.pos
    return { offset: [before[0] - after[0], before[1] - after[1], before[2] - after[2]] }
  }

  get backlog(): number {
    return this.pending.length
  }
}
