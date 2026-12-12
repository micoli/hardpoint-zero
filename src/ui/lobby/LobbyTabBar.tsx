import { useI18n } from '../../i18n/language'
import { LOBBY_TABS, type LobbyTab } from './lobbyTabs'

interface Props {
  current: LobbyTab
  tabs?: readonly LobbyTab[]
  onSelect: (tab: LobbyTab) => void
}

export const LobbyTabBar = ({ current, tabs = LOBBY_TABS, onSelect }: Props) => {
  const { t } = useI18n()

  return (
    <div className="lobby-tabs" role="tablist">
      {tabs.map((tab) => (
        <button key={tab} role="tab" id={`lobby-tab-${tab}`} aria-selected={tab === current} aria-controls="lobby-tab-panel" onClick={() => onSelect(tab)}>
          {t.lobbyTabs[tab]}
        </button>
      ))}
    </div>
  )
}
