import { useState } from 'react';
import type { ArcPack } from '../arcs/contract';
import type { QuestDraft } from '../game/actions';
import { PLAN_SIZE } from '../game/derive';
import type { Cadence, Content, GameState, Quest } from '../game/types';
import { CADENCE_NAMES, STAT_NAMES } from './names';
import { QuestForm } from './QuestForm';

const NOTES: Record<Cadence, string> = {
  daily: `Choose up to ${PLAN_SIZE} for Today.`,
  weekly: 'Always on Today. Each one counts once a week.',
  milestone: 'On Today until you finish it.',
};

interface Props {
  state: GameState;
  content: Content;
  pack: ArcPack;
  onSave(draft: QuestDraft): string | null;
  onRemove(quest: Quest): void;
  onPlan(questIds: string[]): void;
}

export function Quests({ state, content, pack, onSave, onRemove, onPlan }: Props) {
  const { plan } = state;
  /** `null` is a new quest, `undefined` is no form. */
  const [open, setOpen] = useState<Quest | null>();
  const full = plan.length >= PLAN_SIZE;
  const toggle = (id: string) => onPlan(plan.includes(id) ? plan.filter((x) => x !== id) : [...plan, id]);
  const note = (cadence: Cadence) => (cadence === 'daily' ? `${NOTES.daily} ${plan.length} / ${PLAN_SIZE} chosen.` : NOTES[cadence]);
  return (
    <>
      <header className="screen-head quests-head">
        <h1>Write your <span>own quests.</span></h1>
        <button type="button" className="finish" onClick={() => setOpen(null)}><span>Add quest</span><span aria-hidden="true">+</span></button>
      </header>
      {(Object.keys(NOTES) as Cadence[]).map((cadence) => {
        const quests = content.quests.filter((q) => q.cadence === cadence);
        return (
          <section key={cadence} className="quest-group" aria-labelledby={`group-${cadence}`}>
            <div className="section-title"><h2 id={`group-${cadence}`}>{CADENCE_NAMES[cadence]}</h2><span className="rule" /><p className="group-note">{note(cadence)}</p></div>
            {quests.length === 0 && <p className="empty">No quests here yet.</p>}
            <ul className="quest-list">
              {quests.map((quest) => {
                const planned = plan.includes(quest.id);
                const done = cadence === 'milestone' && state.done.includes(quest.id);
                return (
                  <li key={quest.id} data-on={(cadence === 'daily' ? planned : !done) || undefined}>
                    <img src={pack.art.panels[quest.stat]} alt="" />
                    <div className="quest-line">
                      <h3>{quest.title}</h3>
                      <p>{quest.stat} {STAT_NAMES[quest.stat]} <b>+{quest.xp} XP</b>{done && ' / done'}</p>
                    </div>
                    {cadence === 'daily' && (
                      <label className="check">
                        <input type="checkbox" checked={planned} disabled={full && !planned} onChange={() => toggle(quest.id)} aria-label={`Show ${quest.title} on Today`} />
                        <span aria-hidden="true">On Today</span>
                      </label>
                    )}
                    <div className="quest-tools">
                      <button type="button" className="text-button" aria-label={`Edit ${quest.title}`} onClick={() => setOpen(quest)}>Edit</button>
                      <button type="button" className="text-button" aria-label={`Remove ${quest.title}`} onClick={() => onRemove(quest)}>Remove</button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {open !== undefined && <QuestForm quest={open} onSave={onSave} onClose={() => setOpen(undefined)} />}
    </>
  );
}
