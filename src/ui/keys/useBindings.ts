import { useSyncExternalStore } from 'react'
import { getBindings, getLayout, subscribeBindings } from '../../game/input/bindingStore'

export const useBindings = () => useSyncExternalStore(subscribeBindings, getBindings)

export const useLayout = () => useSyncExternalStore(subscribeBindings, getLayout)
