import type { Meta, StoryObj } from '@storybook/react-vite'
import { ROSTER } from '../stories/fixtures'
import { MatchClock } from './MatchClock'

const meta = { title: 'Hud/MatchClock', component: MatchClock, args: { phase: 'playing', clock: 312, roster: ROSTER, selfId: 'b', killLimit: 30 } } satisfies Meta<typeof MatchClock>

export default meta

type Story = StoryObj<typeof meta>

export const Playing: Story = {}

export const Warmup: Story = { args: { phase: 'lobby' } }
