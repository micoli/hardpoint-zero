export const LOBBY_TABS = ['players', 'skins', 'match', 'settings'] as const

export const PAUSE_TABS: readonly LobbyTab[] = ['players', 'settings']

export type LobbyTab = (typeof LOBBY_TABS)[number]
