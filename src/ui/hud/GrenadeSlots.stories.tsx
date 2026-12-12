import type { Meta, StoryObj } from '@storybook/react-vite'
import { GrenadeSlots } from './GrenadeSlots'

const meta = { title: 'Hud/GrenadeSlots', component: GrenadeSlots, args: { loadout: ['rifle', 'pistol', 'knife', 'frag', 'flash', 'smoke'], slot: 4 } } satisfies Meta<typeof GrenadeSlots>

export default meta

type Story = StoryObj<typeof meta>

export const AllThree: Story = {}

export const OnlySmoke: Story = { args: { loadout: ['rifle', 'pistol', 'knife', null, null, 'smoke'], slot: 0 } }

export const None: Story = { args: { loadout: ['rifle', 'pistol', 'knife', null, null, null] } }
