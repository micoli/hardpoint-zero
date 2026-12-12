import type { Meta, StoryObj } from '@storybook/react-vite'
import { BindingRow } from './BindingRow'

const meta = {
  title: 'Keys/BindingRow',
  component: BindingRow,
  args: { command: 'fire', codes: ['Mouse0', 'KeyJ'], listening: null, onListen: () => {} },
  render: (args) => (
    <table>
      <tbody>
        <BindingRow {...args} />
      </tbody>
    </table>
  ),
} satisfies Meta<typeof BindingRow>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Listening: Story = { args: { listening: 1 } }
