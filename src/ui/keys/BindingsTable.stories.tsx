import type { Meta, StoryObj } from '@storybook/react-vite'
import { DEFAULT_BINDINGS } from '../../game/input/keybindings'
import { BindingsTable } from './BindingsTable'

const meta = { title: 'Keys/BindingsTable', component: BindingsTable, args: { bindings: DEFAULT_BINDINGS.mouse, target: null, onListen: () => {} } } satisfies Meta<typeof BindingsTable>

export default meta

type Story = StoryObj<typeof meta>

export const Mouse: Story = {}

export const Trackpad: Story = { args: { bindings: DEFAULT_BINDINGS.trackpad } }

export const Listening: Story = { args: { target: { command: 'fire', slot: 1 } } }
