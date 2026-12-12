import type { Meta, StoryObj } from '@storybook/react-vite'
import { LobbyTabBar } from './LobbyTabBar'

const meta = { title: 'Lobby/LobbyTabBar', component: LobbyTabBar, args: { current: 'players', onSelect: () => {} } } satisfies Meta<typeof LobbyTabBar>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}
