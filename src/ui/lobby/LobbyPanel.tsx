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
import type { LobbyTab } from './lobbyTabs'

interface Props {
  roster: RosterEntry[]
  selfId: string
  host: string
  settings: Settings
  controls?: HostControls
  onSkin?: (skin: string) => void
  initialTab?: LobbyTab
}

export const LobbyPanel = ({ roster, selfId, host, settings, controls, onSkin, initialTab = 'players' }: Props) => {
  const { t } = useI18n()
  const [tab, setTab] = useState<LobbyTab>(initialTab)
  const self = roster.find((player) => player.id === selfId)
  const present = roster.filter((player) => player.connected).length

  return (
    <details className="lobby-panel" open>
      <summary>
        {t.lobbyTitle}
        <small className="tally">{t.playerTally(present)}</small>
      </summary>
      <p className="setting-note">{t.warmup}</p>
      <LobbyTabBar current={tab} onSelect={setTab} />
      <div className="lobby-tab-panel" id="lobby-tab-panel" role="tabpanel" aria-labelledby={`lobby-tab-${tab}`}>
        {tab === 'players' && <LobbyPlayersTab roster={roster} selfId={selfId} host={host} />}
        {tab === 'skins' && <LobbySkinsTab team={settings.mode === 'deathmatch' ? null : (self?.team ?? null)} current={self?.skin ?? null} onPick={onSkin} />}
        {tab === 'match' && <LobbyMatchTab settings={settings} onChange={controls?.configure} />}
        {tab === 'settings' && <SettingsPanel />}
      </div>
      <footer>
        {controls ? (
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
