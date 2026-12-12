import { useState } from 'react'
import { useI18n } from '../../i18n/language'
import { Modal } from '../common/Modal'
import { SettingsPanel } from './SettingsPanel'

export const SettingsDialog = ({ onClose }: { onClose: () => void }) => {
  const { t } = useI18n()
  const [capturing, setCapturing] = useState(false)

  return (
    <Modal label={t.settings} className="settings-dialog" keepOpen={capturing} onClose={onClose}>
      <h2>{t.settings}</h2>
      <SettingsPanel onCapturing={setCapturing} />
      <footer>
        <button className="primary" onClick={onClose}>
          {t.close}
        </button>
      </footer>
    </Modal>
  )
}
