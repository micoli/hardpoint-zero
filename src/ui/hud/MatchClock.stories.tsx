import type { Meta, StoryObj } from '@storybook/react-vite'
import { ROSTER } from '../stories/fixtures'
import { MatchClock } from './MatchClock'
import { SOLO_MATCH } from './matchInfo'

const meta = { title: 'Hud/MatchClock', component: MatchClock, args: { phase: 'playing', clock: 312, roster: ROSTER, selfId: 'b', match: SOLO_MATCH } } satisfies Meta<typeof MatchClock>

export default meta

type Story = StoryObj<typeof meta>

export const Playing: Story = {}

export const Warmup: Story = { args: { phase: 'lobby' } }

export const Rounds: Story = {
  args: { clock: 84, match: { ...SOLO_MATCH, mode: 'bomb', scores: { vanguard: 3, syndicate: 5 }, round: { number: 9, stage: 'live', winner: null, reason: null } } },
}
