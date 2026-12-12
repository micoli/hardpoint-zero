import type { Meta, StoryObj } from '@storybook/react-vite'
import { Restarting } from '../stories/Restarting'
import { RenameDialog } from './RenameDialog'

const meta = { title: 'Menu/RenameDialog', component: RenameDialog, args: { onClose: () => {} } } satisfies Meta<typeof RenameDialog>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: { current: 'P1', onRename: () => {} },
  render: (args) => <Restarting>{(restart) => <RenameDialog {...args} onClose={restart} />}</Restarting>,
}
