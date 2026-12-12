import type { Meta, StoryObj } from '@storybook/react-vite'
import { ScopeOverlay } from './ScopeOverlay'

const meta = { title: 'Hud/ScopeOverlay', component: ScopeOverlay } satisfies Meta<typeof ScopeOverlay>

export default meta

type Story = StoryObj<typeof meta>

export const Scoped: Story = {}
