import { resetPreferences } from '../../game/preferences'
import { useI18n } from '../../i18n/language'
import { ControlsSection } from './ControlsSection'
import { DisplaySection } from './DisplaySection'
import { SoundSection } from './SoundSection'

export const SettingsPanel = () => {
  const { t } = useI18n()

  return (
    <div className="settings-panel">
      <ControlsSection />
      <DisplaySection />
      <SoundSection />
      <button className="reset" onClick={resetPreferences}>
        {t.resetSettings}
      </button>
    </div>
  )
}
