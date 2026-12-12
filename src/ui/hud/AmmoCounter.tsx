import { useI18n } from '../../i18n/language'
import { WEAPONS, type WeaponId } from '../../shared/core/weapons'

interface Props {
  weapon: WeaponId
  ammo: number
  reserve: number
  reloading: boolean
}

export const AmmoCounter = ({ weapon, ammo, reserve, reloading }: Props) => {
  const { t } = useI18n()
  const low = ammo <= WEAPONS[weapon].magazine / 4

  return (
    <div className={`ammo${low ? ' low' : ''}`}>
      <small>{WEAPONS[weapon].name}</small>
      {reloading ? (
        <strong className="reloading">{t.reloading}</strong>
      ) : (
        <strong>
          {ammo}
          <span> / {reserve}</span>
        </strong>
      )}
    </div>
  )
}
