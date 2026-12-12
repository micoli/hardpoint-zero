import { INPUT_PROFILES } from '../../game/input/profiles'
import { LIMITS, presetOf, setPreferences, TRACKPAD_PRESETS, type HoldModes, type TrackpadPreset } from '../../game/preferences'
import { useI18n } from '../../i18n/language'
import { SettingChoice } from './SettingChoice'
import { SettingSlider } from './SettingSlider'
import { SettingToggle } from './SettingToggle'
import { usePreferences } from './usePreferences'

const MODES = ['hold', 'toggle'] as const

export const ControlsSection = () => {
  const { t } = useI18n()
  const preferences = usePreferences()
  const { profile } = preferences
  const modes = preferences.holdModes[profile]
  const setMode = (key: keyof HoldModes) => (mode: HoldModes[keyof HoldModes]) =>
    setPreferences({ holdModes: { ...preferences.holdModes, [profile]: { ...modes, [key]: mode } } })

  return (
    <section>
      <h4>{t.controls}</h4>
      <SettingChoice label={t.inputProfile} value={profile} choices={INPUT_PROFILES} format={(choice) => t.profiles[choice]} onChange={(next) => setPreferences({ profile: next })} />
      <p className="setting-note">{t.inputProfileHint}</p>
      {profile === 'trackpad' && (
        <SettingChoice
          label={t.trackpadSpeed}
          value={presetOf(preferences.sensitivity.trackpad)}
          choices={Object.keys(TRACKPAD_PRESETS) as TrackpadPreset[]}
          format={(preset) => t.trackpadPresets[preset]}
          onChange={(preset) => setPreferences({ sensitivity: { ...preferences.sensitivity, trackpad: TRACKPAD_PRESETS[preset] } })}
        />
      )}
      <SettingSlider
        label={t.sensitivity}
        value={preferences.sensitivity[profile]}
        min={LIMITS.sensitivity[0]}
        max={LIMITS.sensitivity[1]}
        step={0.05}
        onChange={(value) => setPreferences({ sensitivity: { ...preferences.sensitivity, [profile]: value } })}
      />
      {profile === 'trackpad' && (
        <>
          <SettingSlider label={t.smoothing} value={preferences.smoothing} min={LIMITS.smoothing[0]} max={LIMITS.smoothing[1]} step={0.05} onChange={(smoothing) => setPreferences({ smoothing })} />
          <SettingSlider label={t.acceleration} value={preferences.acceleration} min={LIMITS.acceleration[0]} max={LIMITS.acceleration[1]} step={0.1} onChange={(acceleration) => setPreferences({ acceleration })} />
        </>
      )}
      {profile !== 'touch' && (
        <>
          <SettingChoice label={t.crouchMode} value={modes.crouch} choices={MODES} format={(mode) => t[mode]} onChange={setMode('crouch')} />
          <SettingChoice label={t.walkMode} value={modes.walk} choices={MODES} format={(mode) => t[mode]} onChange={setMode('walk')} />
          <SettingChoice label={t.scopeMode} value={modes.scope} choices={MODES} format={(mode) => t[mode]} onChange={setMode('scope')} />
        </>
      )}
      <SettingToggle label={t.invertY} checked={preferences.invertY} onChange={(invertY) => setPreferences({ invertY })} />
    </section>
  )
}
