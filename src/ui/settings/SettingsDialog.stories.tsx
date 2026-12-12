import type { Meta, StoryObj } from '@storybook/react-vite'
import { Restarting } from '../stories/Restarting'
import { SettingsDialog } from './SettingsDialog'

const meta = { title: 'Settings/SettingsDialog', component: SettingsDialog, args: { onClose: () => {} } } satisfies Meta<typeof SettingsDialog>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = { render: () => <Restarting>{(restart) => <SettingsDialog onClose={restart} />}</Restarting> }
