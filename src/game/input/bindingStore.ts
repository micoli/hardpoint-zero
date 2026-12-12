import { getPreferences, subscribePreferences } from '../preferences'
import { readItem, writeItem } from '../storage'
import { DEFAULT_BINDINGS, parseBindings, type Bindings } from './keybindings'
import { INPUT_PROFILES, type InputProfile } from './profiles'

const keyOf = (profile: InputProfile) => `keybindings:${profile}`

const stored = Object.fromEntries(
  INPUT_PROFILES.map((profile) => [profile, parseBindings(readItem(keyOf(profile)), DEFAULT_BINDINGS[profile])]),
) as Record<InputProfile, Bindings>
let layout: ReadonlyMap<string, string> | undefined
const listeners = new Set<() => void>()

const notify = () => listeners.forEach((listener) => listener())

type KeyboardApi = { getLayoutMap?: () => Promise<ReadonlyMap<string, string>> }

// Only some browsers expose the layout; elsewhere the labels follow the QWERTY layout.
if (typeof navigator !== 'undefined') {
  void (navigator as Navigator & { keyboard?: KeyboardApi }).keyboard?.getLayoutMap?.().then((map) => {
    layout = map
    notify()
  })
}

subscribePreferences(notify)

// The bindings of the input profile in use.
export const getBindings = (): Bindings => stored[getPreferences().profile]

export const getLayout = () => layout

export const setBindings = (bindings: Bindings) => {
  const profile = getPreferences().profile
  stored[profile] = bindings
  writeItem(keyOf(profile), JSON.stringify(bindings))
  notify()
}

export const resetBindings = () => {
  const profile = getPreferences().profile
  stored[profile] = DEFAULT_BINDINGS[profile]
  writeItem(keyOf(profile), null)
  notify()
}

export const subscribeBindings = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
