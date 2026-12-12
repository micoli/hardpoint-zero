// Mouse and trackpad movement in pixels is turned into radians; a trackpad's short jerky strokes are smoothed and sped up.
export const RADIANS_PER_PIXEL = 0.0022
export const RADIANS_PER_TOUCH_PIXEL = 0.0065
const ACCELERATION_SPEED = 1500
const MAX_GAIN_SPEED = 1.5

export class LookFilter {
  private carried: [number, number] = [0, 0]

  constructor(
    private smoothing = 0,
    private acceleration = 0,
  ) {}

  configure(smoothing: number, acceleration: number): void {
    this.smoothing = smoothing
    this.acceleration = acceleration
  }

  apply(dx: number, dy: number, dt: number): [number, number] {
    const speed = Math.hypot(dx, dy) / Math.max(dt, 1e-3)
    const gain = 1 + this.acceleration * Math.min(speed / ACCELERATION_SPEED, MAX_GAIN_SPEED)
    const keep = this.smoothing
    this.carried = [this.carried[0] * keep + dx * gain * (1 - keep), this.carried[1] * keep + dy * gain * (1 - keep)]
    return this.carried
  }

  reset(): void {
    this.carried = [0, 0]
  }
}
