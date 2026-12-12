import type { Meta, StoryObj } from '@storybook/react-vite'
import { DamageIndicators } from './DamageIndicators'

const meta = {
  title: 'Hud/DamageIndicators',
  component: DamageIndicators,
  args: { marks: [{ id: 1, angle: 0 }, { id: 2, angle: Math.PI / 2 }] },
} satisfies Meta<typeof DamageIndicators>

export default meta

type Story = StoryObj<typeof meta>

export const FrontAndRight: Story = {}
