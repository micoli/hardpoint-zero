import type { Meta, StoryObj } from '@storybook/react-vite'
import { Vitals } from './Vitals'

const meta = { title: 'Hud/Vitals', component: Vitals, args: { health: 100, protectedFor: 0 } } satisfies Meta<typeof Vitals>

export default meta

type Story = StoryObj<typeof meta>

export const Healthy: Story = {}

export const Low: Story = { args: { health: 18 } }

export const Protected: Story = { args: { protectedFor: 1.2 } }
