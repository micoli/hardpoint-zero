interface Props {
  label: string
  checked: boolean
  onChange?: (checked: boolean) => void
}

export const SettingToggle = ({ label, checked, onChange }: Props) => (
  <label className="row toggle">
    <span>{label}</span>
    <input type="checkbox" role="switch" checked={checked} disabled={!onChange} onChange={(e) => onChange?.(e.target.checked)} />
  </label>
)
