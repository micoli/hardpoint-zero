import type { Meta, StoryObj } from '@storybook/react-vite'
import { SettingChoice } from './SettingChoice'

const meta = { title: 'Settings/SettingChoice', component: SettingChoice<number>, args: { label: 'Kill limit', value: 30, choices: [10, 20, 30, 50] } } satisfies Meta<typeof SettingChoice<number>>

export default meta

type Story = StoryObj<typeof meta>

export const Editable: Story = { args: { onChange: () => {} } }

export const ReadOnly: Story = {}
