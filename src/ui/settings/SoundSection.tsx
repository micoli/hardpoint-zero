import { LIMITS, setPreferences } from '../../game/preferences'
import { useI18n } from '../../i18n/language'
import { MuteButton } from '../menu/MuteButton'
import { SettingSlider } from './SettingSlider'
import { usePreferences } from './usePreferences'

export const SoundSection = () => {
  const { t } = useI18n()
  const { volume } = usePreferences()

  return (
    <section>
      <h4>{t.sound}</h4>
      <SettingSlider label={t.volume} value={volume} min={LIMITS.volume[0]} max={LIMITS.volume[1]} step={0.05} format={(value) => `${Math.round(value * 100)} %`} onChange={(next) => setPreferences({ volume: next })} />
      <div className="row">
        <span>{t.mute}</span>
        <MuteButton />
      </div>
    </section>
  )
}
