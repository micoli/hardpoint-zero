import type { Meta, StoryObj } from '@storybook/react-vite'
import { HitMarker } from './HitMarker'

const meta = { title: 'Hud/HitMarker', component: HitMarker, args: { hit: { id: 1, head: false, kill: false } } } satisfies Meta<typeof HitMarker>

export default meta

type Story = StoryObj<typeof meta>

export const Body: Story = {}

export const Head: Story = { args: { hit: { id: 2, head: true, kill: false } } }

export const Kill: Story = { args: { hit: { id: 3, head: false, kill: true } } }
