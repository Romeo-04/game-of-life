import { useEffect, useRef, useState } from 'react';
import { BADGE_NAME_MAX, type BadgeDraft, MAX_BADGES } from '../game/actions';
import { type Badge, type Stat, STATS } from '../game/types';

const EXAMPLES = ['Early bird', 'Thirty days', 'First guide', 'Big lift', 'Calm week'];
const BLANK: BadgeDraft = { name: '', stat: 'INT' };

interface Props {
  badges: Badge[];
  /** Ids of the earned badges. They stay as they are. */
  earned: string[];
  /** Gives the reason when the badges were not saved. */
  onSave(drafts: BadgeDraft[]): string | null;
  onClose(): void;
}

export function BadgesForm({ badges, earned, onSave, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const fixed = badges.filter((b) => earned.includes(b.id));
  const [lines, setLines] = useState<BadgeDraft[]>(badges.filter((b) => !earned.includes(b.id)).map((b) => ({ ...b })));
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => dialog.current?.showModal(), []);
  /** One free line follows the last filled one, up to the limit. */
  const filled = lines.findLastIndex((line) => line.name.trim()) + 1;
  const count = Math.max(0, Math.min(MAX_BADGES - fixed.length, filled + 1));
  const write = (i: number, part: Partial<BadgeDraft>) => {
    setLines(Array.from({ length: Math.max(count, i + 1) }, (_, n) => (n === i ? { ...(lines[n] ?? BLANK), ...part } : lines[n] ?? BLANK)));
    setProblem(null);
  };
  const save = () => {
    const drafts = [...fixed, ...lines];
    // Earned badges come first in the form, so the order alone is no change.
    const key = (list: BadgeDraft[]) => list.filter((d) => d.name.trim()).map((d) => `${d.id}|${d.name}|${d.stat}`).toSorted().join();
    const reason = key(drafts) === key(badges) ? null : onSave(drafts);
    if (reason) setProblem(reason);
    else dialog.current?.close();
  };
  const names = [...fixed, ...lines].map((b) => b.name.trim().toLowerCase());
  return (
    <dialog ref={dialog} className="quest-form" aria-labelledby="badges-form-title" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); save(); }}>
        <h2 id="badges-form-title">Badges</h2>
        <fieldset className="field badge-lines">
          <legend>Badge and the stat that gets its 50 XP</legend>
          {fixed.map((b) => (
            <div key={b.id} className="badge-line" data-earned>
              <p>{b.name}</p>
              <p>{b.stat} <span>earned</span></p>
            </div>
          ))}
          {Array.from({ length: count }, (_, i) => (
            <div key={i} className="badge-line">
              <input type="text" autoComplete="off" maxLength={BADGE_NAME_MAX} placeholder={EXAMPLES.find((x) => !names.includes(x.toLowerCase())) ?? ''} aria-label={`Badge ${i + 1}`} value={lines[i]?.name ?? ''} onChange={(e) => write(i, { name: e.target.value })} />
              <select aria-label={`Stat ${i + 1}`} value={lines[i]?.stat ?? BLANK.stat} onChange={(e) => write(i, { stat: e.target.value as Stat })}>
                {STATS.map((stat) => <option key={stat} value={stat}>{stat}</option>)}
              </select>
            </div>
          ))}
        </fieldset>
        <p className="group-note">
          Up to {MAX_BADGES} badges. Empty a line to remove its badge.{fixed.length > 0 && ' An earned badge stays as it is.'}
        </p>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="form-end">
          <button type="button" className="finish-small" onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="submit" className="finish"><span>Save badges</span><span aria-hidden="true">↗</span></button>
        </div>
      </form>
    </dialog>
  );
}
