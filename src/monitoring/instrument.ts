import * as Sentry from '@sentry/react'
import { isDebugging } from '../ui/debug/debugParams'
import { scrubBreadcrumb, scrubEvent } from './scrub'

const dsn = import.meta.env.VITE_SENTRY_DSN

// Nothing personal leaves the device: no user, no cookie, no header, no query, no seat token.
if (dsn && !isDebugging()) {
  Sentry.init({
    dsn,
    release: __RELEASE_NAME__,
    environment: import.meta.env.MODE,
    integrations: [Sentry.browserTracingIntegration()],
    tracesSampleRate: 1,
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, urlQueryParams: false, httpBodies: [] },
    beforeSend: scrubEvent,
    beforeSendTransaction: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
  })
}
