import { useSyncExternalStore } from 'react'
import type { HudStore } from '../../game/hudStore'

export const useHud = (store: HudStore) => useSyncExternalStore(store.subscribe, store.get)
