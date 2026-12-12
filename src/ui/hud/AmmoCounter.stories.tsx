import type { Meta, StoryObj } from '@storybook/react-vite'
import { AmmoCounter } from './AmmoCounter'

const meta = { title: 'Hud/AmmoCounter', component: AmmoCounter, args: { weapon: 'rifle', ammo: 30, reserve: 90, reloading: false } } satisfies Meta<typeof AmmoCounter>

export default meta

type Story = StoryObj<typeof meta>

export const Full: Story = {}

export const Low: Story = { args: { ammo: 4 } }

export const Knife: Story = { args: { weapon: 'knife', ammo: 0, reserve: 0 } }

export const Grenade: Story = { args: { weapon: 'frag', ammo: 1, reserve: 0 } }

export const Reloading: Story = { args: { weapon: 'pistol', reloading: true } }
