import type { Meta, StoryObj } from '@storybook/react-vite'
import { ConnectionNotice } from './ConnectionNotice'

const meta = { title: 'Screens/ConnectionNotice', component: ConnectionNotice, args: { error: null, onQuit: () => {} } } satisfies Meta<typeof ConnectionNotice>

export default meta

type Story = StoryObj<typeof meta>

export const Connecting: Story = {}

export const Full: Story = { args: { error: 'full' } }
