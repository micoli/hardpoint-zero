import type { Meta, StoryObj } from '@storybook/react-vite'
import { SoundSection } from './SoundSection'

const meta = { title: 'Settings/SoundSection', component: SoundSection } satisfies Meta<typeof SoundSection>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}
