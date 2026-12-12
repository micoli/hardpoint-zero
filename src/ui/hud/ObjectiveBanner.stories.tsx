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

export const Hostages: Story = { args: { objective: { kind: 'hostage', hostages: [{ id: 0, state: 'free', leader: null, pos: [0, 0, 0] }, { id: 1, state: 'dead', leader: null, pos: [0, 0, 0] }] }, carrying: false } }

export const FreeingHostage: Story = { args: { ...Hostages.args, hint: 'rescue', progress: 0.5 } }

export const LeadingHostage: Story = { args: { ...Hostages.args, leading: true } }

export const FlagCarried: Story = { args: { objective: { kind: 'flag', flags: [{ team: 'vanguard', state: 'home', carrier: null, pos: [0, 0, 0] }, { team: 'syndicate', state: 'carried', carrier: 'a', pos: [0, 0, 0] }] }, team: 'vanguard', carrying: true } }

export const FlagLost: Story = { args: { objective: { kind: 'flag', flags: [{ team: 'vanguard', state: 'carried', carrier: 'b', pos: [0, 0, 0] }, { team: 'syndicate', state: 'home', carrier: null, pos: [0, 0, 0] }] }, team: 'vanguard', carrying: false } }
