import { joinRoom } from 'trystero'
import type { Message, Transport } from './transport'

const APP_ID = 'hardpoint-zero'

export const createTrysteroTransport = (code: string): Transport => {
  const room = joinRoom({ appId: APP_ID }, code)
  const action = room.makeAction<any>('game')

  return {
    selfId: () => room.getSelf().then(({ peerId }) => peerId),
    listen: (handlers) => {
      action.onMessage((message: Message, { peerId }) => handlers.message(message, peerId))
      room.onPeerJoin(({ peerId }) => handlers.peerJoin(peerId))
      room.onPeerLeave(({ peerId }) => handlers.peerLeave(peerId))
    },
    send: (message, target) => {
      // A peer can drop between two ticks; its departure is reported by onPeerLeave.
      return action.send(message, { target }).then(
        () => {},
        () => {},
      )
    },
    leave: () => room.leave(),
    ping: (peerId) => room.ping(peerId),
  }
}
