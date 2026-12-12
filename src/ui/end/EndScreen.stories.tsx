import type { Meta, StoryObj } from '@storybook/react-vite'
import { CONTROLS, ROSTER } from '../stories/fixtures'
import { EndScreen } from './EndScreen'

const meta = { title: 'End/EndScreen', component: EndScreen, args: { roster: ROSTER, selfId: 'b', winner: 'a' } } satisfies Meta<typeof EndScreen>

export default meta

type Story = StoryObj<typeof meta>

export const Guest: Story = {}

export const Host: Story = { args: { controls: CONTROLS } }

export const Draw: Story = { args: { winner: null } }
