import type { Meta, StoryObj } from '@storybook/react-vite'
import { TopMenu } from './TopMenu'

const meta = {
  title: 'Menu/TopMenu',
  component: TopMenu,
  args: { code: 'ABCD', rejoin: 'https://example.test/#ABCD', shareable: true, name: 'Kestrel', onRename: () => {}, onQuit: () => {} },
} satisfies Meta<typeof TopMenu>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}
