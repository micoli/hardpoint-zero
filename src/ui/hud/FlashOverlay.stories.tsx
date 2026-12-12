import type { Meta, StoryObj } from '@storybook/react-vite'
import { FlashOverlay } from './FlashOverlay'

const meta = { title: 'Hud/FlashOverlay', component: FlashOverlay, args: { seconds: 3 } } satisfies Meta<typeof FlashOverlay>

export default meta

type Story = StoryObj<typeof meta>

export const Blinded: Story = {}

export const Recovering: Story = { args: { seconds: 0.4 } }

export const Clear: Story = { args: { seconds: 0 } }
