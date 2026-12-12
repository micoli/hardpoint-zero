export const LOBBY_TABS = ['players', 'match', 'settings'] as const

export type LobbyTab = (typeof LOBBY_TABS)[number]
