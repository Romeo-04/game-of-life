import { useEffect, useRef, useState } from 'react';
import { dayAndMonth, nextMonthStart } from '../game/dates';
import { MAX_REWARDS, PRICE_MAX, REWARD_NAME_MAX, type RewardDraft } from '../game/actions';
import type { Reward } from '../game/types';

const EXAMPLES = ['Coffee treat', 'New book', 'Game night', 'Nice meal out', 'Day trip'];

/** What the player typed. A price that is not a whole number becomes `NaN`, so the rules can say why. */
interface Line { id?: string; name: string; price: string }

interface Props {
  rewards: Reward[];
  today: string;
  /** Gives the reason when the rewards were not saved. */
  onSave(drafts: RewardDraft[]): string | null;
  onClose(): void;
}

export function RewardsForm({ rewards, today, onSave, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [lines, setLines] = useState<Line[]>(rewards.map(({ id, name, price }) => ({ id, name, price: String(price) })));
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => dialog.current?.showModal(), []);
  /** One free line follows the last filled one, up to the limit. */
  const filled = lines.findLastIndex((line) => line.name.trim() || line.price.trim()) + 1;
  const count = Math.min(MAX_REWARDS, Math.max(1, filled + 1));
  const write = (i: number, part: Partial<Line>) => {
    setLines(Array.from({ length: Math.max(count, i + 1) }, (_, n) => (n === i ? { ...(lines[n] ?? { name: '', price: '' }), ...part } : lines[n] ?? { name: '', price: '' })));
    setProblem(null);
  };
  const save = () => {
    const drafts = lines.map(({ id, name, price }) => ({ ...(id ? { id } : {}), name, price: /^\s*\d+\s*$/.test(price) ? Number(price) : price.trim() ? Number.NaN : 0 }));
    const same = drafts.filter((d) => d.name.trim() || d.price).map((d) => `${d.id}|${d.name}|${d.price}`).join() === rewards.map((r) => `${r.id}|${r.name}|${r.price}`).join();
    const reason = same ? null : onSave(drafts);
    if (reason) setProblem(reason);
    else dialog.current?.close();
  };
  return (
    <dialog ref={dialog} className="quest-form" aria-labelledby="rewards-form-title" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); save(); }}>
        <h2 id="rewards-form-title">Rewards</h2>
        <fieldset className="field reward-lines">
          <legend>Reward and price in coins</legend>
          {Array.from({ length: count }, (_, i) => (
            <div key={i} className="reward-line">
              <input type="text" autoComplete="off" maxLength={REWARD_NAME_MAX} placeholder={EXAMPLES.find((x) => !lines.some((line) => line.name.trim().toLowerCase() === x.toLowerCase())) ?? ''} aria-label={`Reward ${i + 1}`} value={lines[i]?.name ?? ''} onChange={(e) => write(i, { name: e.target.value })} />
              <input type="text" inputMode="numeric" autoComplete="off" maxLength={String(PRICE_MAX).length} placeholder="100" aria-label={`Price ${i + 1}`} value={lines[i]?.price ?? ''} onChange={(e) => write(i, { price: e.target.value })} />
            </div>
          ))}
        </fieldset>
        <p className="group-note">Up to {MAX_REWARDS} rewards. Empty a line to remove its reward. After today, the next change is on {dayAndMonth(nextMonthStart(today))}.</p>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <div className="form-end">
          <button type="button" className="finish-small" onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="submit" className="finish"><span>Save rewards</span><span aria-hidden="true">↗</span></button>
        </div>
      </form>
    </dialog>
  );
}
