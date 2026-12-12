export const CODE_LENGTH = 6

const gamePath = (code: string) => `${import.meta.env.BASE_URL}game/${code}`

export const inviteUrl = (code: string) => `${location.origin}${gamePath(code)}?join`

// The token stays in the fragment, which the page host never receives.
export const rejoinUrl = (code: string, token: string) => `${inviteUrl(code)}#seat=${encodeURIComponent(token)}`

export const rejoinToken = () => new URLSearchParams(location.hash.slice(1)).get('seat')

export const invitedCode = () => {
  const code = location.pathname.match(/\/game\/([^/]+)\/?$/)?.[1].toUpperCase()
  return code?.length === CODE_LENGTH ? code : null
}

export const isAutoJoin = () => new URLSearchParams(location.search).has('join')

// Without the join flag, the home screen only fills in the code.
export const rememberCode = (code: string) => history.replaceState(null, '', gamePath(code))
