import { describe, expect, it } from 'vitest'
import { isLocalHost } from './isLocalHost'

describe('isLocalHost', () => {
  it.each(['localhost', 'game.localhost', 'mac.local', '127.0.0.1', '[::1]', '10.0.0.4', '172.20.1.2', '192.168.2.99'])(
    'accepts %s',
    (hostname) => expect(isLocalHost(hostname)).toBe(true),
  )

  it.each(['someone.github.io', 'localhost.example.com', '8.8.8.8', '172.32.0.1', '10.example.com'])(
    'rejects %s',
    (hostname) => expect(isLocalHost(hostname)).toBe(false),
  )
})
