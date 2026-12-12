import type { Meta, StoryObj } from '@storybook/react-vite'
import { SETTINGS } from '../stories/fixtures'
import { LobbyMatchTab } from './LobbyMatchTab'

const meta = { title: 'Lobby/LobbyMatchTab', component: LobbyMatchTab, args: { settings: SETTINGS } } satisfies Meta<typeof LobbyMatchTab>

export default meta

type Story = StoryObj<typeof meta>

export const Host: Story = { args: { onChange: () => {} } }

export const Guest: Story = {}
