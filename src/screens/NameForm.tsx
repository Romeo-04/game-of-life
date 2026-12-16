import { useState } from 'react';
import { NAME_MAX } from '../game/actions';

interface Props {
  /** The name that is in use now. */
  name?: string;
  /** The text of the button. */
  action: string;
  /** The main button of the page. */
  main?: boolean;
  /** Gives the reason when the name was not saved. */
  onName(name: string): Promise<string | null>;
}

export function NameForm({ name: current = '', action, main, onName }: Props) {
  const [name, setName] = useState(current);
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <form className="name-form" onSubmit={async (e) => { e.preventDefault(); setProblem(await onName(name)); }}>
      <label className="field">
        <span>Your player name</span>
        <input
          type="text" autoComplete="off" maxLength={NAME_MAX} value={name}
          aria-describedby={problem ? 'name-problem' : undefined} aria-invalid={problem ? true : undefined}
          onChange={(e) => { setName(e.target.value); setProblem(null); }}
        />
      </label>
      <button type="submit" className={main ? 'finish' : 'finish-small'}><span>{action}</span>{main && <span aria-hidden="true">↗</span>}</button>
      {problem && <p id="name-problem" className="problem" role="alert">{problem}</p>}
    </form>
  );
}
