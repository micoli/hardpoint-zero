// Worker timers keep firing when the host tab is in the background.
export const startTicker = (intervalMs: number, onTick: () => void): (() => void) => {
  const source = `setInterval(() => postMessage(0), ${intervalMs})`
  const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
  const worker = new Worker(url)
  worker.onmessage = onTick
  return () => {
    worker.terminate()
    URL.revokeObjectURL(url)
  }
}
