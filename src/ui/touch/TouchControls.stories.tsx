import type { Meta, StoryObj } from '@storybook/react-vite'
import { createTouchState } from '../../game/input/touchState'
import { TouchControls } from './TouchControls'

const meta = { title: 'Touch/TouchControls', component: TouchControls, args: { state: createTouchState() } } satisfies Meta<typeof TouchControls>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}
