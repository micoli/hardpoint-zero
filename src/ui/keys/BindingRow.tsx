import { SLOTS, type Command } from '../../game/input/keybindings'
import { useI18n } from '../../i18n/language'
import { KeyName } from './KeyName'

interface Props {
  command: Command
  codes: string[]
  listening: number | null
  onListen: (slot: number) => void
}

export const BindingRow = ({ command, codes, listening, onListen }: Props) => {
  const { t } = useI18n()

  return (
    <tr>
      <th scope="row">{t.commands[command]}</th>
      {Array.from({ length: SLOTS }, (_, slot) => (
        <td key={slot}>
          <button className={listening === slot ? 'listening' : undefined} aria-pressed={listening === slot} onClick={() => onListen(slot)}>
            {listening === slot ? t.pressKey : codes[slot] ? <KeyName code={codes[slot]} /> : t.unbound}
          </button>
        </td>
      ))}
    </tr>
  )
}
