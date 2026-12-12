import { useState, type ReactNode } from 'react'

// Mounts its content again once it asks for it, so that a story never ends.
export const Restarting = ({ children }: { children: (restart: () => void) => ReactNode }) => {
  const [round, setRound] = useState(0)
  return <div key={round}>{children(() => setRound((count) => count + 1))}</div>
}
