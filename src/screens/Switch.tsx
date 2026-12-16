interface Props<T extends string | number> {
  /** What the choice is about. */
  label: string;
  /** Without it, only screen readers get the label. */
  visible?: boolean;
  options: readonly T[];
  value: T;
  /** The text of an option. Without it, the option is the text. */
  name?(option: T): string;
  onChange(value: T): void;
}

export function Switch<T extends string | number>({ label, visible, options, value, name = String, onChange }: Props<T>) {
  return (
    <fieldset className="switch">
      <legend className={visible ? undefined : 'sr-only'}>{label}</legend>
      {options.map((option) => (
        <label key={option}>
          <input type="radio" name={label} checked={option === value} onChange={() => onChange(option)} />
          <span>{name(option)}</span>
        </label>
      ))}
    </fieldset>
  );
}
