import { useI18n } from '../../i18n/language'
import { Modal } from '../common/Modal'
import { SettingsPanel } from './SettingsPanel'

export const SettingsDialog = ({ onClose }: { onClose: () => void }) => {
  const { t } = useI18n()

  return (
    <Modal label={t.settings} className="settings-dialog" onClose={onClose}>
      <h2>{t.settings}</h2>
      <SettingsPanel />
      <footer>
        <button className="primary" onClick={onClose}>
          {t.close}
        </button>
      </footer>
    </Modal>
  )
}
