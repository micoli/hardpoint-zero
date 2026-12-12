import type { Meta, StoryObj } from '@storybook/react-vite'
import { ControlsSection } from './ControlsSection'

const meta = { title: 'Settings/ControlsSection', component: ControlsSection } satisfies Meta<typeof ControlsSection>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}
