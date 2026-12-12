import { readItem, writeItem } from '../../game/storage'

const NAME_KEY = 'playerName'
const SKIN_KEY = 'playerSkin'
const tokenKey = (code: string) => `playerToken:${code}`

export const savePlayerName = (name: string) => writeItem(NAME_KEY, name)

export const loadPlayerName = (): string => {
  const saved = readItem(NAME_KEY)?.trim()
  if (saved) return saved
  const name = `Recruit-${crypto.getRandomValues(new Uint16Array(1))[0]! % 1000}`
  savePlayerName(name)
  return name
}

export const savePlayerSkin = (skin: string) => writeItem(SKIN_KEY, skin)

export const loadPlayerSkin = (): string | null => readItem(SKIN_KEY)

export const savePlayerToken = (code: string, token: string) => writeItem(tokenKey(code), token)

// Per game and shared by the tabs of a browser: the last tab to join takes the place.
export const loadPlayerToken = (code: string): string => {
  const saved = readItem(tokenKey(code))
  if (saved) return saved
  const token = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
  savePlayerToken(code, token)
  return token
}
