import type { Meta, StoryObj } from '@storybook/react-vite'
import { Restarting } from '../stories/Restarting'
import { InviteDialog } from './InviteDialog'

const meta = { title: 'Menu/InviteDialog', component: InviteDialog, args: { code: 'ABCD', onClose: () => {} } } satisfies Meta<typeof InviteDialog>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: { copied: false },
  render: (args) => <Restarting>{(restart) => <InviteDialog {...args} onClose={restart} />}</Restarting>,
}

export const Copied: Story = { ...Default, args: { copied: true } }
