import type { Meta, StoryObj } from '@storybook/react-vite'
import { BuyMenu } from './BuyMenu'

const meta = {
  title: 'Buy/BuyMenu',
  component: BuyMenu,
  args: { money: 2400, economy: true, loadout: [null, 'pistol', 'knife', null, null, null], armor: 0, helmet: false, onBuy: () => {}, onClose: () => {} },
} satisfies Meta<typeof BuyMenu>

export default meta

type Story = StoryObj<typeof meta>

export const Paying: Story = {}

export const Poor: Story = { args: { money: 300 } }

export const Equipped: Story = { args: { loadout: ['rifle', 'pistol', 'knife', 'frag', null, 'smoke'], armor: 100, helmet: true } }

export const Free: Story = { args: { economy: false, money: 0 } }

export const Defender: Story = { args: { defusable: true } }
