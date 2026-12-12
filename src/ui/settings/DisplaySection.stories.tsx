import type { Meta, StoryObj } from '@storybook/react-vite'
import { DisplaySection } from './DisplaySection'

const meta = { title: 'Settings/DisplaySection', component: DisplaySection } satisfies Meta<typeof DisplaySection>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}
