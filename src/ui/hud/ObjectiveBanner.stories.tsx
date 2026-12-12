import type { Meta, StoryObj } from '@storybook/react-vite'
import { ObjectiveBanner } from './ObjectiveBanner'

const meta = {
  title: 'Hud/ObjectiveBanner',
  component: ObjectiveBanner,
  args: { objective: { kind: 'bomb', state: 'carried', pos: [0, 0, 0], carrier: 'a', site: null, fuse: 0 }, carrying: true, hint: null, progress: 0 },
} satisfies Meta<typeof ObjectiveBanner>

export default meta

type Story = StoryObj<typeof meta>

export const Carrying: Story = {}

export const Planting: Story = { args: { hint: 'plant', progress: 0.4 } }

export const Planted: Story = { args: { objective: { kind: 'bomb', state: 'planted', pos: [0, 0, 0], carrier: null, site: 'A', fuse: 31 }, carrying: false } }

export const Defusing: Story = { args: { objective: { kind: 'bomb', state: 'planted', pos: [0, 0, 0], carrier: null, site: 'A', fuse: 31 }, carrying: false, hint: 'defuse', progress: 0.7 } }
