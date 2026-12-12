import { keyLabel } from '../../game/input/keybindings'
import { useI18n } from '../../i18n/language'
import { useLayout } from './useBindings'

export const KeyName = ({ code }: { code: string }) => {
  const { t } = useI18n()
  const layout = useLayout()
  const mouse = code.match(/^Mouse(\d)$/)

  if (mouse) return <>{t.mouseButton(Number(mouse[1]))}</>
  if (code === 'WheelUp') return <>{t.wheelUp}</>
  if (code === 'WheelDown') return <>{t.wheelDown}</>
  if (code === 'Space') return <>{t.spaceKey}</>
  return <>{keyLabel(code, layout)}</>
}
