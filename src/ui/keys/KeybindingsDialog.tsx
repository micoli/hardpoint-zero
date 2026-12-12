import { resetBindings } from '../../game/input/bindingStore'
import { useI18n } from '../../i18n/language'
import { Modal } from '../common/Modal'
import { usePreferences } from '../settings/usePreferences'
import { BindingsTable } from './BindingsTable'
import { useKeyCapture } from './useKeyCapture'

export const KeybindingsDialog = ({ onClose }: { onClose: () => void }) => {
  const { t } = useI18n()
  const { profile } = usePreferences()
  const { bindings, target, listen } = useKeyCapture()

  return (
    <Modal label={t.keybindings} className="keybindings-dialog" keepOpen={target !== null} onClose={onClose}>
      <h2>
        {t.keybindings} <small>{t.profiles[profile]}</small>
      </h2>
      <p>{t.keybindingsHint}</p>
      <BindingsTable bindings={bindings} target={target} onListen={listen} />
      <footer>
        <button onClick={resetBindings}>{t.resetKeys}</button>
        <button className="primary" onClick={onClose}>
          {t.close}
        </button>
      </footer>
    </Modal>
  )
}
