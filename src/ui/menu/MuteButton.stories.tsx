import type { Meta, StoryObj } from '@storybook/react-vite'
import { MuteButton } from './MuteButton'

const meta = { title: 'Menu/MuteButton', component: MuteButton } satisfies Meta<typeof MuteButton>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}
