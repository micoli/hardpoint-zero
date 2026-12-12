import type { Meta, StoryObj } from '@storybook/react-vite'
import { ClickToPlay } from './ClickToPlay'

const meta = { title: 'Hud/ClickToPlay', component: ClickToPlay, args: { onPlay: () => {} } } satisfies Meta<typeof ClickToPlay>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}
