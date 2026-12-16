interface Props<T extends string> {
  /** What the choice is about, for screen readers. */
  label: string;
  options: readonly T[];
  value: T;
  onChange(value: T): void;
}

export function Switch<T extends string>({ label, options, value, onChange }: Props<T>) {
  return (
    <fieldset className="switch">
      <legend className="sr-only">{label}</legend>
      {options.map((option) => (
        <label key={option}>
          <input type="radio" name={label} checked={option === value} onChange={() => onChange(option)} />
          <span>{option}</span>
        </label>
      ))}
    </fieldset>
  );
}
