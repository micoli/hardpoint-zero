export const TEAMS = ['vanguard', 'syndicate'] as const

export type Team = (typeof TEAMS)[number]

export const otherTeam = (team: Team): Team => (team === 'vanguard' ? 'syndicate' : 'vanguard')

export const TEAM_COLORS: Record<Team, string> = { vanguard: '#3f8fe0', syndicate: '#e0553f' }
