import { useEffect, useRef, useState } from 'react';
import { MAX_STEPS, QUEST_XP, type QuestDraft, TITLE_MAX } from '../game/actions';
import { type Cadence, type Quest, type Stat, STATS } from '../game/types';
import { Lines } from './Lines';
import { CADENCE_NAMES, STAT_NAMES } from './names';
import { Switch } from './Switch';

const CADENCES = Object.keys(CADENCE_NAMES) as Cadence[];
const EXAMPLES = ['The first small thing', 'The next one'];
const NEW: QuestDraft = { title: '', stat: 'INT', xp: QUEST_XP.daily[0]!, cadence: 'daily' };

/** An imported quest keeps its own XP size as a choice. */
function sizesFor(cadence: Cadence, quest: Quest | null): number[] {
  const own = quest?.cadence === cadence ? [quest.xp] : [];
  return [...new Set([...QUEST_XP[cadence], ...own])].toSorted((a, b) => a - b);
}

interface Props {
  /** `null` for a new quest. */
  quest: Quest | null;
  /** The finished steps of this chapter. */
  done?: number[];
  /** Gives the reason when the quest was not saved. */
  onSave(draft: QuestDraft): string | null;
  onClose(): void;
}

export function QuestForm({ quest, done, onSave, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<QuestDraft>(quest ?? NEW);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => dialog.current?.showModal(), []);
  const change = (part: Partial<QuestDraft>) => setDraft((old) => ({ ...old, ...part }));
  const repeat = (cadence: Cadence) => {
    const sizes = sizesFor(cadence, quest);
    change({ cadence, xp: sizes.includes(draft.xp) ? draft.xp : sizes[0]! });
  };
  const save = () => {
    const reason = onSave(draft);
    if (reason) setProblem(reason);
    else dialog.current?.close();
  };
  return (
    <dialog ref={dialog} className="quest-form" aria-labelledby="quest-form-title" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); save(); }}>
        <h2 id="quest-form-title">{quest ? 'Edit quest' : 'New quest'}</h2>
        <label className="field">
          <span>What will you do?</span>
          <input
            type="text" autoComplete="off" maxLength={TITLE_MAX} placeholder="Draw for 15 minutes" value={draft.title}
            aria-describedby={problem ? 'quest-problem' : undefined} aria-invalid={problem ? true : undefined}
            onChange={(e) => { change({ title: e.target.value }); setProblem(null); }}
          />
        </label>
        {problem && <p id="quest-problem" className="problem" role="alert">{problem}</p>}
        <Switch label="Stat" visible options={STATS} value={draft.stat} name={(stat: Stat) => `${stat} ${STAT_NAMES[stat]}`} onChange={(stat) => change({ stat })} />
        <Switch label="How often" visible options={CADENCES} value={draft.cadence} name={(cadence) => CADENCE_NAMES[cadence]} onChange={repeat} />
        {draft.cadence === 'milestone' && (
          <Lines
            legend="Small steps, in order (you can skip this)" name="Step" values={draft.steps ?? []} most={Math.max(MAX_STEPS, quest?.steps?.length ?? 0)}
            maxLength={TITLE_MAX} examples={EXAMPLES} done={done} onChange={(steps) => { change({ steps }); setProblem(null); }}
          />
        )}
        <Switch label="XP and coins" visible options={sizesFor(draft.cadence, quest)} value={draft.xp} name={(xp) => `+${xp}`} onChange={(xp) => change({ xp })} />
        <div className="form-end">
          <button type="button" className="finish-small" onClick={() => dialog.current?.close()}>Cancel</button>
          <button type="submit" className="finish">{quest ? 'Save changes' : 'Add quest'}</button>
        </div>
      </form>
    </dialog>
  );
}
