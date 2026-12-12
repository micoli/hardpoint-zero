interface Props {
  hit: { id: number; head: boolean; kill: boolean }
}

// Re-keyed on every hit so its animation starts over.
export const HitMarker = ({ hit }: Props) => {
  if (hit.id === 0) return null

  return <div key={hit.id} className={`hit-marker${hit.head ? ' head' : ''}${hit.kill ? ' kill' : ''}`} aria-hidden />
}
