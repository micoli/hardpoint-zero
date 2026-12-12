import type { Meta, StoryObj } from '@storybook/react-vite'
import { Restarting } from '../stories/Restarting'
import { RejoinDialog } from './RejoinDialog'

const meta = { title: 'Menu/RejoinDialog', component: RejoinDialog, args: { url: 'https://example.test/?rejoin=token#ABCD', onClose: () => {} } } satisfies Meta<typeof RejoinDialog>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = { render: (args) => <Restarting>{(restart) => <RejoinDialog {...args} onClose={restart} />}</Restarting> }
