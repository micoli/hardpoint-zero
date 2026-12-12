import type { Meta, StoryObj } from '@storybook/react-vite'
import { Stats } from './Stats'

const meta = { title: 'Hud/Stats', component: Stats, args: { fps: 60, ping: 42 } } satisfies Meta<typeof Stats>

export default meta

type Story = StoryObj<typeof meta>

export const Guest: Story = {}

export const Host: Story = { args: { ping: null } }
