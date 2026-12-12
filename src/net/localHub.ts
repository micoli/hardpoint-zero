import type { Message, Transport, TransportHandlers } from './transport'

export class LocalHub {
  latencyMs = 0
  private readonly peers = new Map<string, TransportHandlers>()
  private readonly cut = new Map<string, TransportHandlers>()

  connect(id: string): Transport {
    return {
      selfId: () => Promise.resolve(id),
      listen: (handlers) => {
        this.peers.forEach((other, otherId) => {
          this.deliver(() => other.peerJoin(id))
          this.deliver(() => handlers.peerJoin(otherId))
        })
        this.peers.set(id, handlers)
      },
      send: (message, target) => this.send(id, message, target),
      leave: () => {
        if (!this.peers.delete(id)) return
        this.peers.forEach((other) => this.deliver(() => other.peerLeave(id)))
      },
    }
  }

  // A network outage: the peer and the others lose sight of each other until it is healed.
  disconnect(id: string): void {
    const handlers = this.peers.get(id)
    if (!handlers) return
    this.peers.delete(id)
    this.cut.set(id, handlers)
    this.peers.forEach((other, otherId) => {
      this.deliver(() => other.peerLeave(id))
      this.deliver(() => handlers.peerLeave(otherId))
    })
  }

  reconnect(id: string): void {
    const handlers = this.cut.get(id)
    if (!handlers) return
    this.cut.delete(id)
    this.peers.forEach((other, otherId) => {
      this.deliver(() => other.peerJoin(id))
      this.deliver(() => handlers.peerJoin(otherId))
    })
    this.peers.set(id, handlers)
  }

  private send(from: string, message: Message, target?: string): void {
    this.peers.forEach((handlers, id) => {
      if (id === from || (target && target !== id)) return
      const copy = structuredClone(message)
      this.deliver(() => handlers.message(copy, from))
    })
  }

  private deliver(task: () => void): void {
    setTimeout(task, this.latencyMs)
  }
}
