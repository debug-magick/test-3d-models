export function Choices<T extends string | number>({
  value,
  options,
  onChange,
  columns = 2,
  label,
}: {
  value: T
  options: { key: T; label: string }[]
  onChange: (value: T) => void
  columns?: number
  label?: string
}) {
  return (
    <div className="selector" role={label ? 'group' : undefined} aria-label={label} style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}>
      {options.map((option) => (
        <button
          key={option.key}
          className={value === option.key ? 'sel on' : 'sel'}
          aria-pressed={value === option.key}
          onClick={() => onChange(option.key)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
