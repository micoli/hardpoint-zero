import type { Meta, StoryObj } from '@storybook/react-vite'
import { Crosshair } from './Crosshair'

const meta = { title: 'Hud/Crosshair', component: Crosshair, args: { gap: 6 } } satisfies Meta<typeof Crosshair>

export default meta

type Story = StoryObj<typeof meta>

export const Still: Story = {}

export const Spread: Story = { args: { gap: 22 } }
