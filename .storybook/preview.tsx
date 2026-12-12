import type { Preview } from '@storybook/react-vite'
import { LanguageProvider } from '../src/i18n/LanguageProvider'
import '../src/ui/styles.css'

const preview: Preview = {
  parameters: { layout: 'fullscreen', controls: { expanded: true } },
  decorators: [
    (Story) => (
      <LanguageProvider>
        <main className="fullscreen">
          <div className="screen">
            <Story />
          </div>
        </main>
      </LanguageProvider>
    ),
  ],
}

export default preview
