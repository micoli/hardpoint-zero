import { describe, expect, it } from 'vitest'
import { scrubBreadcrumb, scrubEvent, withoutFragment } from './scrub'

describe('scrub', () => {
  it('drops the seat token of a rejoin link', () => {
    expect(withoutFragment('https://x.io/game/ABCDEF?join#seat=secret')).toBe('https://x.io/game/ABCDEF?join')
  })

  it('keeps a url without fragment', () => {
    expect(withoutFragment('https://x.io/game/ABCDEF')).toBe('https://x.io/game/ABCDEF')
  })

  it('scrubs the request url of an event', () => {
    expect(scrubEvent({ request: { url: 'https://x.io/#seat=secret' } }).request?.url).toBe('https://x.io/')
  })

  it('scrubs navigation breadcrumbs', () => {
    const breadcrumb = scrubBreadcrumb({ category: 'navigation', data: { from: '/#seat=a', to: '/game/X?join#seat=b' } })
    expect(breadcrumb.data).toEqual({ from: '/', to: '/game/X?join' })
  })
})
