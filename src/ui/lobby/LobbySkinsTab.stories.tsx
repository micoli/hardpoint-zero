import type { Meta, StoryObj } from '@storybook/react-vite'
import { LobbySkinsTab } from './LobbySkinsTab'

const meta = { title: 'Lobby/LobbySkinsTab', component: LobbySkinsTab, args: { team: null, current: 'violet' } } satisfies Meta<typeof LobbySkinsTab>

export default meta

type Story = StoryObj<typeof meta>

export const FreeForAll: Story = {}

export const Vanguard: Story = { args: { team: 'vanguard', current: 'lagoon' } }

export const Syndicate: Story = { args: { team: 'syndicate', current: null } }
