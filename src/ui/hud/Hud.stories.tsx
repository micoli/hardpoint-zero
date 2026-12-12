import type { Meta, StoryObj } from '@storybook/react-vite'
import { hudStore, ROSTER } from '../stories/fixtures'
import { Hud } from './Hud'
import { SOLO_MATCH } from './matchInfo'

const meta = {
  title: 'Hud/Hud',
  component: Hud,
  args: { store: hudStore(), phase: 'playing', clock: 412, match: SOLO_MATCH, roster: ROSTER, selfId: 'a' },
} satisfies Meta<typeof Hud>

export default meta

type Story = StoryObj<typeof meta>

export const Playing: Story = {}

export const Hurt: Story = {
  args: {
    store: hudStore({
      health: 24,
      ammo: 5,
      damage: [{ id: 1, angle: 1.2 }],
      killFeed: [
        { id: 1, killer: 'a', victim: 'b', weapon: 'rifle', head: true },
        { id: 2, killer: 'c', victim: 'a', weapon: 'pistol', head: false },
      ],
    }),
  },
}

export const Dead: Story = { args: { store: hudStore({ alive: false, killedBy: 'b', respawnIn: 1 }) } }

export const Scoreboard: Story = { args: { store: hudStore({ scoreboard: true }) } }

export const Warmup: Story = { args: { phase: 'lobby' } }

export const BombRound: Story = {
  args: {
    store: hudStore({ team: 'vanguard', carrying: true, hint: 'plant', progress: 0.5, roundBased: true }),
    match: { ...SOLO_MATCH, mode: 'bomb', scores: { vanguard: 2, syndicate: 1 }, round: { number: 4, stage: 'live', winner: null, reason: null }, objective: { kind: 'bomb', state: 'carried', pos: [0, 0, 0], carrier: 'a', site: null, fuse: 0 } },
  },
}

export const RoundOver: Story = {
  args: { match: { ...SOLO_MATCH, mode: 'bomb', round: { number: 4, stage: 'over', winner: 'syndicate', reason: 'defused' } } },
}
