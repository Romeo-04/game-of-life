interface Props {
  legend: string;
  values: string[];
  /** The number of lines to show at least, and at most. */
  least?: number;
  most: number;
  maxLength: number;
  examples: string[];
  /** The name of one line for a screen reader, as `Step`. */
  name: string;
  /** The lines that are finished cannot change. `doneWord` says so in the name of the line. */
  done?: number[];
  doneWord?: string;
  onChange(values: string[]): void;
}

/** A short list to write, one text on each line. One free line follows the last text, up to the limit. */
export function Lines({ legend, values, least = 1, most, maxLength, examples, name, done = [], doneWord = 'done', onChange }: Props) {
  const count = Math.min(most, Math.max(least, values.findLastIndex((text) => text.trim()) + 2));
  const write = (i: number, text: string) => onChange(Array.from({ length: count }, (_, n) => (n === i ? text : values[n] ?? '')));
  return (
    <fieldset className="field part-lines">
      <legend>{legend}</legend>
      {Array.from({ length: count }, (_, i) => (
        <input
          key={i} type="text" autoComplete="off" maxLength={maxLength} placeholder={examples[i]} value={values[i] ?? ''}
          aria-label={done.includes(i) ? `${name} ${i + 1}, ${doneWord}` : `${name} ${i + 1}`} disabled={done.includes(i)} onChange={(e) => write(i, e.target.value)}
        />
      ))}
    </fieldset>
  );
}
