import type { Meta, StoryObj } from '@storybook/react-vite'
import { ROSTER } from '../stories/fixtures'
import { Scoreboard } from './Scoreboard'

const meta = { title: 'Hud/Scoreboard', component: Scoreboard, args: { roster: ROSTER, selfId: 'b' } } satisfies Meta<typeof Scoreboard>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}
