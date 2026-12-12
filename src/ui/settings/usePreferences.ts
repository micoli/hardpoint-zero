import { useSyncExternalStore } from 'react'
import { getPreferences, subscribePreferences } from '../../game/preferences'

export const usePreferences = () => useSyncExternalStore(subscribePreferences, getPreferences)
