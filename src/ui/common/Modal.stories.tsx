import type { Meta, StoryObj } from '@storybook/react-vite'
import { Restarting } from '../stories/Restarting'
import { Modal } from './Modal'

const meta = { title: 'Common/Modal', component: Modal, args: { label: 'Example', onClose: () => {}, children: null } } satisfies Meta<typeof Modal>

export default meta

type Story = StoryObj<typeof meta>

export const Default: Story = {
  render: () => <Restarting>{(restart) => <Modal label="Example" onClose={restart}><h2>Example</h2><p>Content</p></Modal>}</Restarting>,
}
