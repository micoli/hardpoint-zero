import { usePreferences } from '../settings/usePreferences'

export const Crosshair = ({ gap }: { gap: number }) => {
  const { crosshair } = usePreferences()

  return (
    <div className={`crosshair ${crosshair.shape}`} style={{ '--gap': `${gap}px`, '--color': crosshair.color } as React.CSSProperties} aria-hidden>
      {crosshair.shape === 'cross' && [0, 1, 2, 3].map((arm) => <i key={arm} />)}
    </div>
  )
}
