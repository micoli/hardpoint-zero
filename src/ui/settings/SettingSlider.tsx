interface Props {
  label: string
  value: number
  min: number
  max: number
  step: number
  format?: (value: number) => string
  onChange: (value: number) => void
}

export const SettingSlider = ({ label, value, min, max, step, format = (v) => v.toFixed(2), onChange }: Props) => (
  <label className="row slider">
    <span>{label}</span>
    <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    <output>{format(value)}</output>
  </label>
)
