import '../monitoring/instrument'
import * as Sentry from '@sentry/react'
import { createRoot } from 'react-dom/client'
import { LanguageProvider } from '../i18n/LanguageProvider'
import './styles.css'
import { App } from './App'

createRoot(document.getElementById('root')!, {
  onUncaughtError: Sentry.reactErrorHandler(),
  onCaughtError: Sentry.reactErrorHandler(),
  onRecoverableError: Sentry.reactErrorHandler(),
}).render(
  <LanguageProvider>
    <App />
  </LanguageProvider>,
)
