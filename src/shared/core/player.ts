import type { GameMap } from '../map/map'
import type { Cmd } from './cmd'
import { move, RUN_SPEED, STEP_SECONDS, type Body } from './movement'
import { mobilityOf, stepArms, type Arms, type Shot, type Throw } from './weapons'

// Everything a player's own commands decide, which their machine predicts and the host confirms.
export interface PlayerSim {
  body: Body
  arms: Arms
}

export interface SimResult {
  sim: PlayerSim
  shots: Shot[]
  throws: Throw[]
  fallDamage: number
}

export const simulate = (sim: PlayerSim, cmd: Cmd, map: GameMap, seed: number): SimResult => {
  const { body, fallDamage } = move(sim.body, cmd, map, mobilityOf(sim.arms))
  const stance = {
    speed: Math.hypot(body.vel[0], body.vel[2]) / RUN_SPEED,
    airborne: !body.onGround,
    crouched: body.crouched,
  }
  const { arms, shots, throws } = stepArms(sim.arms, cmd, stance, seed, STEP_SECONDS)
  return { sim: { body, arms }, shots, throws, fallDamage }
}
