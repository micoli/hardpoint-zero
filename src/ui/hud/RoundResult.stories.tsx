import type { Meta, StoryObj } from '@storybook/react-vite'
import { RoundResult } from './RoundResult'

const meta = { title: 'Hud/RoundResult', component: RoundResult, args: { round: { number: 3, stage: 'over', winner: 'vanguard', reason: 'exploded' } } } satisfies Meta<typeof RoundResult>

export default meta

type Story = StoryObj<typeof meta>

export const Exploded: Story = {}

export const Defused: Story = { args: { round: { number: 3, stage: 'over', winner: 'syndicate', reason: 'defused' } } }
