import { useEffect } from 'react'
import { commandOf } from '../../game/input/keybindings'
import { getBindings } from '../../game/input/bindingStore'
import { useI18n } from '../../i18n/language'
import { DEFUSER_PRICE, HELMET_PRICE, VEST_PRICE } from '../../shared/core/config'
import type { Item } from '../../shared/core/types'
import { WEAPONS, type Loadout } from '../../shared/core/weapons'
import { BuyRow } from './BuyRow'
import { BUY_CATEGORIES, CATALOG } from './catalog'

interface Props {
  money: number
  // When weapons are free, everything is affordable.
  economy: boolean
  loadout: Loadout
  armor: number
  helmet: boolean
  // A defuse kit can be bought: bomb defusal, on the defending side, not yet owned.
  defusable?: boolean
  onBuy: (item: Item) => void
  onClose: () => void
}

export const BuyMenu = ({ money, economy, loadout, armor, helmet, defusable = false, onBuy, onClose }: Props) => {
  const { t } = useI18n()
  const affordable = (price: number) => !economy || money >= price

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.code === 'Escape' || commandOf(getBindings(), event.code) === 'buy') onClose()
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [onClose])

  return (
    <div className="buy-menu" role="dialog" aria-label={t.buyMenu}>
      <header>
        <h2>{t.buyMenu}</h2>
        {economy && <strong className="money">{t.money(money)}</strong>}
        <button onClick={onClose}>{t.close}</button>
      </header>
      <p className="setting-note">{t.buyHint}</p>
      <div className="buy-columns">
        {BUY_CATEGORIES.map((category) => (
          <section key={category}>
            <h3>{t.buyCategories[category]}</h3>
            {CATALOG[category].map((id) => (
              <BuyRow key={id} name={WEAPONS[id].name} price={economy ? WEAPONS[id].price : 0} owned={loadout[WEAPONS[id].slot] === id} affordable={affordable(WEAPONS[id].price)} onBuy={() => onBuy(id)} />
            ))}
          </section>
        ))}
        <section>
          <h3>{t.buyCategories.gear}</h3>
          <BuyRow name={t.vest} price={economy ? VEST_PRICE : 0} owned={armor > 0} affordable={affordable(VEST_PRICE)} onBuy={() => onBuy('vest')} />
          <BuyRow name={t.helmet} price={economy ? HELMET_PRICE : 0} owned={helmet} affordable={affordable(HELMET_PRICE)} onBuy={() => onBuy('helmet')} />
          {defusable && <BuyRow name={t.defuseKit} price={economy ? DEFUSER_PRICE : 0} owned={false} affordable={affordable(DEFUSER_PRICE)} onBuy={() => onBuy('kit')} />}
        </section>
      </div>
    </div>
  )
}
