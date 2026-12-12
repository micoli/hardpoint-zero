import type { Meta, StoryObj } from '@storybook/react-vite'
import { NetOverlay, type PlayerLink } from '@micoli/p2p-game'

const link = (peerId: string, playerId: string, hops: number, direct: boolean, bytesSent: number, bytesReceived: number): PlayerLink => ({
  peerId,
  playerId,
  hops,
  direct,
  bytesSent,
  bytesReceived,
})

let sampled = 0
const session = {
  subscribe: () => () => {},
  links: async () => {
    sampled++
    return [link('a', 'player-1', 1, true, sampled * 30_000, sampled * 4000), link('b', 'player-2', 2, false, sampled * 12_000, sampled * 2500)]
  },
}

const meta = { title: 'Debug/NetOverlay', component: NetOverlay, args: { session } } satisfies Meta<typeof NetOverlay>

export default meta

type Story = StoryObj<typeof meta>

export const HostView: Story = {}
