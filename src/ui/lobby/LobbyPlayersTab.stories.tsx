import type { Meta, StoryObj } from '@storybook/react-vite'
import { ROSTER } from '../stories/fixtures'
import { LobbyPlayersTab } from './LobbyPlayersTab'

const meta = { title: 'Lobby/LobbyPlayersTab', component: LobbyPlayersTab, args: { roster: ROSTER, selfId: 'b', host: 'a' } } satisfies Meta<typeof LobbyPlayersTab>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}
