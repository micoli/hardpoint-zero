import type { Meta, StoryObj } from '@storybook/react-vite'
import type { Session } from '../../net/session'
import { ResumePrompt } from './ResumePrompt'

const session: Session = {
  interpolationDelay: 0,
  subscribe: () => () => {},
  subscribeVoice: () => () => {},
  sendInput: () => {},
  act: () => {},
  leave: () => {},
}

const meta = {
  title: 'Screens/ResumePrompt',
  component: ResumePrompt,
  args: { session, searchMs: 0, onResume: () => {}, onDiscard: () => {} },
} satisfies Meta<typeof ResumePrompt>

export default meta

type Story = StoryObj<typeof meta>

export const NoHostFound: Story = {}
