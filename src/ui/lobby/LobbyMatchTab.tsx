import { useI18n } from '../../i18n/language'
import { BOT_DIFFICULTIES, SETTING_CHOICES, type Settings } from '../../shared/core/settings'
import { MAPS } from '../../shared/map/map'
import { SettingChoice } from '../settings/SettingChoice'
import { SettingToggle } from '../settings/SettingToggle'

interface Props {
  settings: Settings
  onChange?: (changes: Partial<Settings>) => void
}

export const LobbyMatchTab = ({ settings, onChange }: Props) => {
  const { t } = useI18n()
  const change = <K extends keyof Settings>(key: K) => onChange && ((value: Settings[K]) => onChange({ [key]: value }))

  return (
    <>
      {!onChange && <p className="setting-note">{t.settingsHostOnly}</p>}
      <SettingChoice label={t.map} value={settings.map} choices={Object.keys(MAPS)} format={(id) => MAPS[id]?.name ?? id} onChange={change('map')} />
      <SettingChoice label={t.mode} value={settings.mode} choices={MAPS[settings.map]?.modes ?? ['deathmatch']} format={(mode) => t.modes[mode]} onChange={change('mode')} />
      {settings.mode === 'deathmatch' && <SettingChoice label={t.killLimit} value={settings.killLimit} choices={SETTING_CHOICES.killLimit} onChange={change('killLimit')} />}
      {(settings.mode === 'deathmatch' || settings.mode === 'flag') && <SettingChoice label={t.minutes} value={settings.minutes} choices={SETTING_CHOICES.minutes} onChange={change('minutes')} />}
      {(settings.mode === 'bomb' || settings.mode === 'hostage') && <SettingChoice label={t.rounds} value={settings.rounds} choices={SETTING_CHOICES.rounds} onChange={change('rounds')} />}
      {settings.mode !== 'deathmatch' && <SettingToggle label={t.friendlyFire} checked={settings.friendlyFire} onChange={change('friendlyFire')} />}
      <SettingChoice label={t.bots} value={settings.bots} choices={SETTING_CHOICES.bots} onChange={change('bots')} />
      {settings.bots > 0 && (
        <SettingChoice
          label={t.botDifficulty}
          value={settings.botDifficulty}
          choices={BOT_DIFFICULTIES}
          format={(difficulty) => t.difficulties[difficulty]}
          onChange={change('botDifficulty')}
        />
      )}
      <SettingToggle label={t.economy} checked={settings.economy} onChange={change('economy')} />
      {settings.economy && <SettingChoice label={t.startMoney} value={settings.startMoney} choices={SETTING_CHOICES.startMoney} onChange={change('startMoney')} />}
      <SettingToggle label={t.aimAssist} checked={settings.aimAssist} onChange={change('aimAssist')} />
    </>
  )
}
