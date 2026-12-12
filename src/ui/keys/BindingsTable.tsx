import { COMMANDS, type Bindings } from '../../game/input/keybindings'
import { BindingRow } from './BindingRow'
import type { CaptureTarget } from './useKeyCapture'

interface Props {
  bindings: Bindings
  target: CaptureTarget | null
  onListen: (target: CaptureTarget) => void
}

export const BindingsTable = ({ bindings, target, onListen }: Props) => (
  <table className="bindings-table">
    <tbody>
      {COMMANDS.map((command) => (
        <BindingRow
          key={command}
          command={command}
          codes={bindings[command]}
          listening={target?.command === command ? target.slot : null}
          onListen={(slot) => onListen({ command, slot })}
        />
      ))}
    </tbody>
  </table>
)
