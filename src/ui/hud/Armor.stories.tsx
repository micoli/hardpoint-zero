import type { Meta, StoryObj } from '@storybook/react-vite'
import { Armor } from './Armor'

const meta = { title: 'Hud/Armor', component: Armor, args: { armor: 100, helmet: true } } satisfies Meta<typeof Armor>

export default meta

type Story = StoryObj<typeof meta>

export const Full: Story = {}

export const WithoutHelmet: Story = { args: { helmet: false, armor: 45 } }

export const Nothing: Story = { args: { armor: 0, helmet: false } }
