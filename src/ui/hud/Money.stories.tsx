import type { Meta, StoryObj } from '@storybook/react-vite'
import { Money } from './Money'

const meta = { title: 'Hud/Money', component: Money, args: { amount: 4800 } } satisfies Meta<typeof Money>

export default meta

type Story = StoryObj<typeof meta>

export const Some: Story = {}

export const Maximum: Story = { args: { amount: 16000 } }
