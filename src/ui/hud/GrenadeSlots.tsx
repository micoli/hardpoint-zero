import { GRENADE_IDS, SLOT, WEAPONS, type Loadout } from '../../shared/core/weapons'

const MARKS = { frag: '●', flash: '✺', smoke: '☁' } as const

interface Props {
  loadout: Loadout
  slot: number
}

export const GrenadeSlots = ({ loadout, slot }: Props) => {
  const carried = GRENADE_IDS.filter((id) => loadout[WEAPONS[id].slot])
  if (carried.length === 0) return null

  return (
    <ul className="grenade-slots">
      {carried.map((id) => (
        <li key={id} className={`${id}${slot === WEAPONS[id].slot ? ' current' : ''}`} title={WEAPONS[id].name}>
          <span aria-hidden>{MARKS[id]}</span>
          <small>{WEAPONS[id].slot - SLOT.melee + 2}</small>
        </li>
      ))}
    </ul>
  )
}
