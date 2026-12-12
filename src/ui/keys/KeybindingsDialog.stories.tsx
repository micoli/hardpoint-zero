import type { Meta, StoryObj } from '@storybook/react-vite'
import { Restarting } from '../stories/Restarting'
import { KeybindingsDialog } from './KeybindingsDialog'

const meta = { title: 'Keys/KeybindingsDialog', component: KeybindingsDialog, args: { onClose: () => {} } } satisfies Meta<typeof KeybindingsDialog>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = { render: () => <Restarting>{(restart) => <KeybindingsDialog onClose={restart} />}</Restarting> }
