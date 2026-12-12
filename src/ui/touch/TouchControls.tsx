import type { TouchState } from '../../game/input/touchState'
import { useI18n } from '../../i18n/language'
import { TouchButton } from './TouchButton'
import { TouchLook } from './TouchLook'
import { TouchStick } from './TouchStick'

export const TouchControls = ({ state }: { state: TouchState }) => {
  const { t } = useI18n()

  return (
    <div className="touch-controls">
      <TouchStick state={state} />
      <TouchLook state={state} />
      <TouchButton state={state} label={t.fire} className="fire" held="fire" aims />
      <TouchButton state={state} label={t.fire} className="fire left" held="fire" />
      <TouchButton state={state} label={t.jump} className="jump" held="jump" />
      <TouchButton state={state} label={t.crouch} className="crouch" toggle="crouch" />
      <TouchButton state={state} label={t.reload} className="reload" pulse="reload" />
      <TouchButton state={state} label={t.switchWeapon} className="switch" pulse="switchWeapon" />
      <TouchButton state={state} label={t.scope} className="scope" toggle="scope" />
      <TouchButton state={state} label={t.buy} className="buy" pulse="buy" />
      <TouchButton state={state} label={t.use} className="use" held="use" />
      <TouchButton state={state} label={t.scores} className="scores" held="scoreboard" />
      <p className="landscape-hint">{t.landscape}</p>
    </div>
  )
}
