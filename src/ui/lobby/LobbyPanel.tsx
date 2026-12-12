import { useState } from 'react'
import { useI18n } from '../../i18n/language'
import type { HostControls } from '../../net/session'
import type { RosterEntry } from '../../shared/core/types'
import type { Settings } from '../../shared/core/settings'
import { SettingsPanel } from '../settings/SettingsPanel'
import { LobbyMatchTab } from './LobbyMatchTab'
import { LobbySkinsTab } from './LobbySkinsTab'
import { LobbyPlayersTab } from './LobbyPlayersTab'
import { LobbyTabBar } from './LobbyTabBar'
import { PAUSE_TABS, type LobbyTab } from './lobbyTabs'

interface Props {
  roster: RosterEntry[]
  selfId: string
  host: string
  settings: Settings
  controls?: HostControls
  onSkin?: (skin: string) => void
  initialTab?: LobbyTab
  onResume?: () => void
}

export const LobbyPanel = ({ roster, selfId, host, settings, controls, onSkin, initialTab = 'players', onResume }: Props) => {
  const { t } = useI18n()
  const [tab, setTab] = useState<LobbyTab>(initialTab)
  const self = roster.find((player) => player.id === selfId)
  const paused = onResume !== undefined
  const present = roster.filter((player) => player.connected).length

  return (
    <details className="lobby-panel" open>
      <summary>
        {paused ? t.pauseTitle : t.lobbyTitle}
        <small className="tally">{t.playerTally(present)}</small>
      </summary>
      {!paused && <p className="setting-note">{t.warmup}</p>}
      <LobbyTabBar current={tab} tabs={paused ? PAUSE_TABS : undefined} onSelect={setTab} />
      <div className="lobby-tab-panel" id="lobby-tab-panel" role="tabpanel" aria-labelledby={`lobby-tab-${tab}`}>
        {tab === 'players' && <LobbyPlayersTab roster={roster} selfId={selfId} host={host} />}
        {tab === 'skins' && <LobbySkinsTab team={settings.mode === 'deathmatch' ? null : (self?.team ?? null)} current={self?.skin ?? null} onPick={onSkin} />}
        {tab === 'match' && <LobbyMatchTab settings={settings} onChange={controls?.configure} />}
        {tab === 'settings' && <SettingsPanel />}
      </div>
      <footer>
        {paused ? (
          <div className="pause-actions">
            <button className="primary start" autoFocus onClick={onResume}>
              {t.resume}
            </button>
            {controls && <button onClick={controls.backToLobby}>{t.stopMatch}</button>}
          </div>
        ) : controls ? (
          <button className="primary start" onClick={controls.start}>
            {t.start}
          </button>
        ) : (
          <p className="waiting">{t.waitingHost}</p>
        )}
      </footer>
    </details>
  )
}
