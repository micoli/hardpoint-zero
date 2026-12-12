import type { Meta, StoryObj } from '@storybook/react-vite'
import { SettingToggle } from './SettingToggle'

const meta = { title: 'Settings/SettingToggle', component: SettingToggle, args: { label: 'Aim assist', checked: true } } satisfies Meta<typeof SettingToggle>

export default meta

type Story = StoryObj<typeof meta>

export const Editable: Story = { args: { onChange: () => {} } }

export const ReadOnly: Story = {}
