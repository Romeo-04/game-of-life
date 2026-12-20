import { useState } from 'react';
import type { ArcPack } from '../arcs/contract';
import { type BossDraft, maxParts, MIN_PARTS, type QuestDraft } from '../game/actions';
import { PLAN_SIZE } from '../game/derive';
import type { Boss, Cadence, Content, GameState, Quest } from '../game/types';
import { BossForm } from './BossForm';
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
  onBoss(draft: BossDraft): string | null;
  onPlan(questIds: string[]): void;
}

export function Quests({ state, content, pack, onSave, onRemove, onBoss, onPlan }: Props) {
  const { plan } = state;
  /** `null` is a new quest, `undefined` is no form. */
  const [open, setOpen] = useState<Quest | null>();
  /** `null` is a new boss, `undefined` is no form. */
  const [bossOpen, setBossOpen] = useState<Boss | null>();
  const { boss } = content;
  const beaten = boss !== null && state.bossPartsDone.length >= boss.parts.length;
  const full = plan.length >= PLAN_SIZE;
  const toggle = (id: string) => onPlan(plan.includes(id) ? plan.filter((x) => x !== id) : [...plan, id]);
  const note = (cadence: Cadence) => (cadence === 'daily' ? `${NOTES.daily} ${plan.length} / ${PLAN_SIZE} chosen.` : NOTES[cadence]);
  return (
    <>
      <header className="screen-head quests-head">
        <h1>Write your <span>own quests.</span></h1>
        <button type="button" className="finish" onClick={() => setOpen(null)}><span>Add quest</span><span aria-hidden="true">+</span></button>
      </header>
      <section className="quest-group" aria-labelledby="group-boss">
        <div className="section-title"><h2 id="group-boss">Boss</h2><span className="rule" /><p className="group-note">One big goal in {MIN_PARTS} to {maxParts(null)} parts.</p></div>
        {!boss && <p className="empty">No boss yet.</p>}
        {boss && (
          <ul className="quest-list">
            <li data-on={!beaten || undefined}>
              <img src={pack.art.panels[boss.stat]} alt="" />
              <div className="quest-line">
                <h3>{boss.title}</h3>
                <p>{boss.stat} {STAT_NAMES[boss.stat]} <b>+{boss.xp} XP</b> / {beaten ? 'defeated' : `${state.bossPartsDone.length} of ${boss.parts.length} parts`}</p>
              </div>
              {!beaten && <div className="quest-tools"><button type="button" className="text-button" aria-label={`Edit ${boss.title}`} onClick={() => setBossOpen(boss)}>Edit</button></div>}
            </li>
          </ul>
        )}
        {(!boss || beaten) && <button type="button" className="finish-small next-boss" onClick={() => setBossOpen(null)}>{boss ? 'Choose the next boss' : 'Choose a boss'}</button>}
      </section>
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
      {bossOpen !== undefined && <BossForm boss={bossOpen} done={bossOpen ? state.bossPartsDone : []} onSave={onBoss} onClose={() => setBossOpen(undefined)} />}
      {open !== undefined && <QuestForm quest={open} onSave={onSave} onClose={() => setOpen(undefined)} />}
    </>
  );
}
