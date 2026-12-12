import type { Meta, StoryObj } from '@storybook/react-vite'
import { ROSTER } from '../stories/fixtures'
import { KillFeed } from './KillFeed'

const meta = {
  title: 'Hud/KillFeed',
  component: KillFeed,
  args: {
    roster: ROSTER,
    selfId: 'a',
    entries: [
      { id: 1, killer: 'a', victim: 'b', weapon: 'rifle', head: true },
      { id: 2, killer: 'c', victim: 'd', weapon: 'pistol', head: false },
      { id: 3, killer: null, victim: 'c', weapon: null, head: false },
    ],
  },
} satisfies Meta<typeof KillFeed>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}
