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
  const { magazine } = WEAPONS[weapon]
  const low = magazine > 1 && ammo <= magazine / 4

  return (
    <div className={`ammo${low ? ' low' : ''}`}>
      <small>{WEAPONS[weapon].name}</small>
      {reloading ? (
        <strong className="reloading">{t.reloading}</strong>
      ) : magazine === 0 ? (
        <strong>—</strong>
      ) : magazine === 1 ? (
        <strong>{ammo}</strong>
      ) : (
        <strong>
          {ammo}
          <span> / {reserve}</span>
        </strong>
      )}
    </div>
  )
}
