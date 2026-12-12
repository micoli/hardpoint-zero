import type { Meta, StoryObj } from '@storybook/react-vite'
import { KeybindingsSection } from './KeybindingsSection'

const meta = { title: 'Keys/KeybindingsSection', component: KeybindingsSection } satisfies Meta<typeof KeybindingsSection>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {}
