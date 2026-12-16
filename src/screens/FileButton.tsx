interface Props { label: string; onFile(text: string): void }

/** A button that opens a JSON file. The same file can be chosen twice. */
export function FileButton({ label, onFile }: Props) {
  return (
    <label className="finish-small file">
      {label}
      <input
        type="file" accept=".json,application/json" className="sr-only"
        onChange={async (e) => {
          const input = e.currentTarget;
          const text = await input.files?.[0]?.text();
          input.value = '';
          if (text !== undefined) onFile(text);
        }}
      />
    </label>
  );
}
