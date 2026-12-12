import type { Breadcrumb, Event } from '@sentry/react'

// A rejoin link carries the seat token in its fragment: whoever reads it can take the player's place.
export const withoutFragment = (url: string): string => url.split('#')[0]

export const scrubEvent = <T extends Event>(event: T): T => {
  if (event.request?.url) event.request.url = withoutFragment(event.request.url)
  return event
}

export const scrubBreadcrumb = (breadcrumb: Breadcrumb): Breadcrumb => {
  const data = breadcrumb.data
  if (!data) return breadcrumb
  for (const key of ['from', 'to', 'url']) {
    if (typeof data[key] === 'string') data[key] = withoutFragment(data[key])
  }
  return breadcrumb
}
