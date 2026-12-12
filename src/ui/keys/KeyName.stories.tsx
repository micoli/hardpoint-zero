import type { Meta, StoryObj } from '@storybook/react-vite'
import { KeyName } from './KeyName'

const meta = { title: 'Keys/KeyName', component: KeyName, args: { code: 'KeyW' } } satisfies Meta<typeof KeyName>

export default meta

type Story = StoryObj<typeof meta>

export const Letter: Story = {}

export const MouseButton: Story = { args: { code: 'Mouse2' } }

export const Wheel: Story = { args: { code: 'WheelUp' } }
