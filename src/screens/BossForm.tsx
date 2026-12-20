import { useEffect, useRef, useState } from 'react';
import { BOSS_TITLE_MAX, BOSS_XP, type BossDraft, maxParts, MIN_PARTS, PART_MAX } from '../game/actions';
import { type Boss, type Stat, STATS } from '../game/types';
import { STAT_NAMES } from './names';
import { Switch } from './Switch';

const NEW: BossDraft = { title: '', stat: 'INT', xp: BOSS_XP[0]!, parts: [] };
const EXAMPLES = ['Plan', 'Build', 'Test', 'Polish', 'Ship'];

interface Props {
  /** `null` for a new boss. */
  boss: Boss | null;
  /** The broken parts of this boss. */
  done: number[];
  /** Gives the reason when the boss was not saved. */
  onSave(draft: BossDraft): string | null;
  onClose(): void;
}

export function BossForm({ boss, done, onSave, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<BossDraft>(boss ?? NEW);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => dialog.current?.showModal(), []);
  const change = (part: Partial<BossDraft>) => {
    setDraft((old) => ({ ...old, ...part }));
    setProblem(null);
  };
  /** One free line follows the last part, up to the limit. */
  const lines = Math.min(maxParts(boss), Math.max(MIN_PARTS, draft.parts.findLastIndex((part) => part.trim()) + 2));
  const write = (i: number, text: string) => change({ parts: Array.from({ length: lines }, (_, n) => (n === i ? text : draft.parts[n] ?? '')) });
  const sizes = [...new Set([...BOSS_XP, ...(boss ? [boss.xp] : [])])].toSorted((a, b) => a - b);
  const save = () => {
    const reason = onSave(draft);
    if (reason) setProblem(reason);
    else dialog.current?.close();
  };
  return (
    <dialog ref={dialog} className="quest-form" aria-labelledby="boss-form-title" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); save(); }}>
        <h2 id="boss-form-title">{boss ? 'Edit boss' : 'New boss'}</h2>
        <label className="field">
          <span>What is your big goal?</span>
          <input type="text" autoComplete="off" maxLength={BOSS_TITLE_MAX} placeholder="Ship the Big Project" value={draft.title} onChange={(e) => change({ title: e.target.value })} />
        </label>
        <fieldset className="field part-lines">
          <legend>Parts, in order</legend>
          {Array.from({ length: lines }, (_, i) => (
            <input
              key={i} type="text" autoComplete="off" maxLength={PART_MAX} placeholder={EXAMPLES[i]} value={draft.parts[i] ?? ''}
              aria-label={done.includes(i) ? `Part ${i + 1}, broken` : `Part ${i + 1}`} disabled={done.includes(i)} onChange={(e) => write(i, e.target.value)}
            />
          ))}
        </fieldset>
        <Switch label="Stat" visible options={STATS} value={draft.stat} name={(stat: Stat) => `${stat} ${STAT_NAMES[stat]}`} onChange={(stat) => change({ stat })} />
        <Switch label="XP and coins" visible options={sizes} value={draft.xp} name={(xp) => `+${xp}`} onChange={(xp) => change({ xp })} />
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="form-end">
          <button type="button" className="finish-small" onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="submit" className="finish"><span>{boss ? 'Save changes' : 'Set boss'}</span><span aria-hidden="true">↗</span></button>
        </div>
      </form>
    </dialog>
  );
}
