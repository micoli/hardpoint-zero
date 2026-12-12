import { useEffect } from 'react'
import { resetBindings } from '../../game/input/bindingStore'
import { useI18n } from '../../i18n/language'
import { usePreferences } from '../settings/usePreferences'
import { BindingsTable } from './BindingsTable'
import { useKeyCapture } from './useKeyCapture'

interface Props {
  // Told when a key is being waited for, so that a window around it keeps Escape for cancelling.
  onCapturing?: (capturing: boolean) => void
}

export const KeybindingsSection = ({ onCapturing }: Props) => {
  const { t } = useI18n()
  const { profile } = usePreferences()
  const { bindings, target, listen } = useKeyCapture()
  const capturing = target !== null

  useEffect(() => onCapturing?.(capturing), [capturing, onCapturing])

  return (
    <section>
      <h4>
        {t.keybindings} <small>{t.profiles[profile]}</small>
      </h4>
      <p className="setting-note">{t.keybindingsHint}</p>
      <BindingsTable bindings={bindings} target={target} onListen={listen} />
      <button onClick={resetBindings}>{t.resetKeys}</button>
    </section>
  )
}
