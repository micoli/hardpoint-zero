import { isLocalHost } from './isLocalHost'

const DEBUG_KEYS = ['debug']

export const debugParams = isLocalHost(location.hostname) ? new URLSearchParams(location.search) : new URLSearchParams()

export const isDebugging = () => DEBUG_KEYS.some((key) => debugParams.has(key))
