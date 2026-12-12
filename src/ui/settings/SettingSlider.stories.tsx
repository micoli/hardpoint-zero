import type { Meta, StoryObj } from '@storybook/react-vite'
import { SettingSlider } from './SettingSlider'

const meta = { title: 'Settings/SettingSlider', component: SettingSlider, args: { label: 'Sensitivity', value: 1, min: 0.1, max: 4, step: 0.05, onChange: () => {} } } satisfies Meta<typeof SettingSlider>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}
