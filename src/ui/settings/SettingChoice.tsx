interface Props<T extends string | number> {
  label: string
  // Null when the current value is none of the choices.
  value: T | null
  choices: readonly T[]
  format?: (choice: T) => string
  onChange?: (choice: T) => void
}

export const SettingChoice = <T extends string | number>({ label, value, choices, format = String, onChange }: Props<T>) => {
  if (!onChange) {
    return (
      <div className="row">
        <span>{label}</span>
        <strong>{value === null ? '' : format(value)}</strong>
      </div>
    )
  }

  return (
    <div className="row">
      <span>{label}</span>
      <div className="segmented" role="group" aria-label={label}>
        {choices.map((choice) => (
          <button key={choice} aria-pressed={choice === value} onClick={() => onChange(choice)}>
            {format(choice)}
          </button>
        ))}
      </div>
    </div>
  )
}
