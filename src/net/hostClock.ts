const SMOOTHING = 0.05

// Estimates the host's game time from snapshots, smoothing out the jitter of their arrival.
export class HostClock {
  private offset: number | null = null

  observe(hostTime: number, localSeconds: number): void {
    const sample = hostTime - localSeconds
    // A snapshot that arrives early is closer to the truth than one that queued: follow it at once.
    if (this.offset === null || sample > this.offset + 0.25 || sample < this.offset - 0.25) this.offset = sample
    else if (sample > this.offset) this.offset = sample
    else this.offset += (sample - this.offset) * SMOOTHING
  }

  now(localSeconds: number): number {
    return this.offset === null ? 0 : localSeconds + this.offset
  }

  reset(): void {
    this.offset = null
  }
}
