import type { Meta, StoryObj } from '@storybook/react-vite'
import { ROSTER } from '../stories/fixtures'
import { DeathNotice } from './DeathNotice'

const meta = { title: 'Hud/DeathNotice', component: DeathNotice, args: { roster: ROSTER, selfId: 'a', killedBy: 'b', respawnIn: 1 } } satisfies Meta<typeof DeathNotice>

export default meta

type Story = StoryObj<typeof meta>

export const Killed: Story = {}

export const Fell: Story = { args: { killedBy: null } }

export const WaitingForRound: Story = { args: { waitsForRound: true } }
