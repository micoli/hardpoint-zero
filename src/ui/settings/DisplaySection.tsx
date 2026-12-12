import { saveNetDebug, useNetDebug } from '@micoli/p2p-game'
import { CROSSHAIR_COLORS, CROSSHAIRS, LIMITS, QUALITIES, setPreferences } from '../../game/preferences'
import { useI18n } from '../../i18n/language'
import { LanguageSwitch } from '../menu/LanguageSwitch'
import { SettingChoice } from './SettingChoice'
import { SettingSlider } from './SettingSlider'
import { SettingToggle } from './SettingToggle'
import { usePreferences } from './usePreferences'

export const DisplaySection = () => {
  const { t } = useI18n()
  const preferences = usePreferences()
  const netDebug = useNetDebug()

  return (
    <section>
      <h4>{t.display}</h4>
      <SettingSlider label={t.fov} value={preferences.fov} min={LIMITS.fov[0]} max={LIMITS.fov[1]} step={1} format={(value) => `${value}°`} onChange={(fov) => setPreferences({ fov })} />
      <SettingChoice label={t.quality} value={preferences.quality} choices={QUALITIES} format={(quality) => t.qualities[quality]} onChange={(quality) => setPreferences({ quality })} />
      <SettingChoice
        label={t.crosshair}
        value={preferences.crosshair.shape}
        choices={CROSSHAIRS}
        format={(shape) => t.crosshairShapes[shape]}
        onChange={(shape) => setPreferences({ crosshair: { ...preferences.crosshair, shape } })}
      />
      <div className="row">
        <span>{t.crosshairColor}</span>
        <div className="swatches" role="group" aria-label={t.crosshairColor}>
          {CROSSHAIR_COLORS.map((color) => (
            <button
              key={color}
              aria-label={color}
              aria-pressed={preferences.crosshair.color === color}
              style={{ background: color }}
              onClick={() => setPreferences({ crosshair: { ...preferences.crosshair, color } })}
            />
          ))}
        </div>
      </div>
      <SettingToggle label={t.showStats} checked={preferences.showStats} onChange={(showStats) => setPreferences({ showStats })} />
      <SettingToggle label={t.netDebug} checked={netDebug} onChange={saveNetDebug} />
      <p className="setting-note">{t.netDebugHint}</p>
      <div className="row">
        <span>{t.language}</span>
        <LanguageSwitch />
      </div>
    </section>
  )
}
