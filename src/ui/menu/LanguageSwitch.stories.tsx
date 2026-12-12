import type { Meta, StoryObj } from '@storybook/react-vite'
import { LanguageSwitch } from './LanguageSwitch'

const meta = { title: 'Menu/LanguageSwitch', component: LanguageSwitch } satisfies Meta<typeof LanguageSwitch>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}
