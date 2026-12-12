import { TEAM_COLORS, type Team } from './teams'

export interface Skin {
  id: string
  // Null for the neutral skins of free-for-all matches.
  team: Team | null
  color: string
}

export const SKINS: Skin[] = [
  { id: 'azure', team: 'vanguard', color: TEAM_COLORS.vanguard },
  { id: 'slate', team: 'vanguard', color: '#5b78b0' },
  { id: 'lagoon', team: 'vanguard', color: '#2fb5b0' },
  { id: 'ember', team: 'syndicate', color: TEAM_COLORS.syndicate },
  { id: 'crimson', team: 'syndicate', color: '#b3343f' },
  { id: 'amber', team: 'syndicate', color: '#e0903f' },
  { id: 'moss', team: null, color: '#7ac74f' },
  { id: 'violet', team: null, color: '#b36ae2' },
  { id: 'sand', team: null, color: '#d9c27a' },
]

export const skinsFor = (team: Team | null): Skin[] => SKINS.filter((skin) => skin.team === team)

// What a player wears: their pick when it suits the match, else their team's first skin, else nothing in particular.
export const resolveSkin = (id: string | null, team: Team | null): Skin | null => {
  const available = skinsFor(team)
  return available.find((skin) => skin.id === id) ?? (team ? available[0]! : null)
}
