import type { DamageMark } from '../../game/hudStore'

export const DamageIndicators = ({ marks }: { marks: DamageMark[] }) => (
  <div className="damage-indicators" aria-hidden>
    {marks.map(({ id, angle }) => (
      <i key={id} style={{ rotate: `${angle}rad` }} />
    ))}
  </div>
)
