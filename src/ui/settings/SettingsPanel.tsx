import { resetPreferences } from '../../game/preferences'
import { useI18n } from '../../i18n/language'
import { KeybindingsSection } from '../keys/KeybindingsSection'
import { ControlsSection } from './ControlsSection'
import { DisplaySection } from './DisplaySection'
import { SoundSection } from './SoundSection'

interface Props {
  onCapturing?: (capturing: boolean) => void
}

export const SettingsPanel = ({ onCapturing }: Props) => {
  const { t } = useI18n()

  return (
    <div className="settings-panel">
      <ControlsSection />
      <KeybindingsSection onCapturing={onCapturing} />
      <DisplaySection />
      <SoundSection />
      <button className="reset" onClick={resetPreferences}>
        {t.resetSettings}
      </button>
    </div>
  )
}
