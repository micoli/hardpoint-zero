import type { Meta, StoryObj } from '@storybook/react-vite'
import { InviteButton } from './InviteButton'

const meta = { title: 'Menu/InviteButton', component: InviteButton, args: { code: 'ABCD', onInvite: () => {} } } satisfies Meta<typeof InviteButton>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}
