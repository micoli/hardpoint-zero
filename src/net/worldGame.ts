import type { HostGame, HostGameFactory } from '@micoli/p2p-game'
import { World } from '../shared/core/world'
import type { GameProtocol } from './protocol'
import type { HostControls } from './session'

const MAX_CMDS_PER_MESSAGE = 16

// The world seen as the game the host runs for the peer-to-peer module.
export class WorldGame implements HostGame<GameProtocol> {
  readonly controls: HostControls = {
    start: () => this.world.start(),
    backToLobby: () => this.world.backToLobby(),
    resume: () => this.world.resume(),
    configure: (changes) => this.world.configure(changes),
  }
  // Last game event each player was sent, so every event reaches everyone once.
  private readonly delivered = new Map<string, number>()

  constructor(readonly world: World = new World()) {}

  get revision() {
    return this.world.revision
  }

  step: HostGame<GameProtocol>['step'] = (seconds) => this.world.step(seconds)

  add: HostGame<GameProtocol>['add'] = (id, name) => {
    const added = this.world.add(id, name)
    if (added) this.delivered.set(id, this.world.lastEvent)
    return added
  }

  has: HostGame<GameProtocol>['has'] = (id) => this.world.has(id)

  nameOf: HostGame<GameProtocol>['nameOf'] = (id) => this.world.player(id)?.name

  disconnect: HostGame<GameProtocol>['disconnect'] = (id) => this.world.disconnect(id)

  reconnect: HostGame<GameProtocol>['reconnect'] = (id) => {
    this.world.reconnect(id)
    this.delivered.set(id, this.world.lastEvent)
  }

  holdPlacesBut: HostGame<GameProtocol>['holdPlacesBut'] = (id) => this.world.holdPlacesBut(id)

  claimHost: HostGame<GameProtocol>['claimHost'] = (id) => void (this.world.host = id)

  setInput: HostGame<GameProtocol>['setInput'] = (id, cmds) => {
    if (!Array.isArray(cmds)) return
    cmds.slice(-MAX_CMDS_PER_MESSAGE).forEach((cmd) => this.world.applyCmd(id, cmd))
  }

  act: HostGame<GameProtocol>['act'] = (id, action) => {
    if (action?.kind === 'buy') return this.world.buy(id, action.item)
    if (action?.kind === 'skin') return this.world.setSkin(id, action.skin)
    if (action?.kind === 'rename') this.world.rename(id, action.name)
  }

  snapshotFor: HostGame<GameProtocol>['snapshotFor'] = (id) => {
    const snapshot = this.world.snapshotFor(id, this.delivered.get(id) ?? this.world.lastEvent)
    this.delivered.set(id, this.world.lastEvent)
    return snapshot
  }

  successor: HostGame<GameProtocol>['successor'] = () => this.world.successor()

  hearing: HostGame<GameProtocol>['hearing'] = () => new Map()

  save: HostGame<GameProtocol>['save'] = () => this.world.save()
}

export const worldGames: HostGameFactory<GameProtocol, WorldGame> = {
  create: () => new WorldGame(),
  restore: (save) => new WorldGame(World.restore(save)),
}
