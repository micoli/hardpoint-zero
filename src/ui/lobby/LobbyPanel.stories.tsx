import type { Meta, StoryObj } from '@storybook/react-vite'
import { CONTROLS, ROSTER, SETTINGS } from '../stories/fixtures'
import { LobbyPanel } from './LobbyPanel'

const meta = { title: 'Lobby/LobbyPanel', component: LobbyPanel, args: { roster: ROSTER, selfId: 'a', host: 'a', settings: SETTINGS } } satisfies Meta<typeof LobbyPanel>

export default meta

type Story = StoryObj<typeof meta>

export const Host: Story = { args: { controls: CONTROLS } }

export const Guest: Story = { args: { selfId: 'b' } }

export const Match: Story = { args: { controls: CONTROLS, initialTab: 'match' } }

export const Paused: Story = { args: { controls: CONTROLS, onResume: () => {} } }

export const PausedGuest: Story = { args: { selfId: 'b', onResume: () => {} } }

export const Settings: Story = { args: { initialTab: 'settings' } }
