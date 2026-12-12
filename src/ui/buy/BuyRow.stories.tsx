import type { Meta, StoryObj } from '@storybook/react-vite'
import { BuyRow } from './BuyRow'

const meta = { title: 'Buy/BuyRow', component: BuyRow, args: { name: 'Halberd AR', price: 2700, owned: false, affordable: true, onBuy: () => {} } } satisfies Meta<typeof BuyRow>

export default meta

type Story = StoryObj<typeof meta>

export const Available: Story = {}

export const TooDear: Story = { args: { affordable: false } }

export const Owned: Story = { args: { owned: true } }
