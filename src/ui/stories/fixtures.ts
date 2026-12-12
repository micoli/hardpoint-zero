import { HudStore, INITIAL_HUD, type HudState } from '../../game/hudStore'
import type { HostControls } from '../../net/session'
import { DEFAULT_SETTINGS } from '../../shared/core/settings'
import type { RosterEntry } from '../../shared/core/types'

export const ROSTER: RosterEntry[] = [
  { id: 'a', name: 'Kestrel', color: '#e4572e', skin: null, connected: true, kills: 12, deaths: 4, bot: false, team: null },
  { id: 'b', name: 'Mako', color: '#4ea5d9', skin: null, connected: true, kills: 9, deaths: 7, bot: false, team: null },
  { id: 'c', name: 'Cinder', color: '#7bc950', skin: null, connected: true, kills: 5, deaths: 9, bot: true, team: null },
  { id: 'd', name: 'Ostrander', color: '#f2c14e', skin: null, connected: false, kills: 2, deaths: 8, bot: false, team: null },
]

export const SETTINGS = DEFAULT_SETTINGS

export const CONTROLS: HostControls = { start: () => {}, backToLobby: () => {}, resume: () => {}, configure: () => {} }

export const hudStore = (changes: Partial<HudState> = {}) => {
  const store = new HudStore()
  store.set({ ...INITIAL_HUD, alive: true, health: 100, ammo: 30, reserve: 90, ...changes })
  return store
}
