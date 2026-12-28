import { useState } from 'react';
import type { ArcPack } from '../arcs/contract';
import { type BossDraft, maxParts, MIN_PARTS, type QuestDraft } from '../game/actions';
import { PLAN_SIZE } from '../game/derive';
import type { Boss, Cadence, Content, GameState, Quest } from '../game/types';
import { BossForm } from './BossForm';
import { Icon, type IconName } from './icons';
import { CADENCE_NAMES, STAT_NAMES } from './names';
import { QuestForm } from './QuestForm';
import { Window } from './Window';

const NOTES: Record<Cadence, string> = {
  daily: `The game picks ${PLAN_SIZE} for you each day. Tick others to change today.`,
  weekly: 'Always on Today. Each one counts once a week.',
  milestone: 'Chapters, in order. The first open one gives your next step. The boss is the end of the path.',
};
const TITLES: Record<Cadence, string> = { ...CADENCE_NAMES, milestone: 'Story path' };
const ICONS: Record<Cadence, IconName> = { daily: 'today', weekly: 'calendar', milestone: 'story' };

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
      <header className="screen-head">
        <h1>Write your <span>own quests.</span></h1>
        <button type="button" className="finish" onClick={() => setOpen(null)}><Icon name="plus" />Add quest</button>
      </header>
      <div className="screen-grid quest-groups">
        <Window id="group-boss" title="Boss" icon="sword" className="quest-group boss-group">
          <p className="group-note">One big goal in {MIN_PARTS} to {maxParts(null)} parts.</p>
          {!boss && <p className="empty">No boss yet.</p>}
          {boss && (
            <ul className="quest-list">
              <li data-on={!beaten || undefined} data-stat={boss.stat}>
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
        </Window>
        {(Object.keys(NOTES) as Cadence[]).map((cadence) => {
          const quests = content.quests.filter((q) => q.cadence === cadence);
          return (
            <Window key={cadence} id={`group-${cadence}`} title={TITLES[cadence]} icon={ICONS[cadence]} className={`quest-group ${cadence}-group`}>
              <p className="group-note">{note(cadence)}</p>
              {quests.length === 0 && <p className="empty">No quests here yet.</p>}
              <ul className="quest-list">
                {quests.map((quest) => {
                  const planned = plan.includes(quest.id);
                  const done = cadence === 'milestone' && state.done.includes(quest.id);
                  return (
                    <li key={quest.id} data-on={(cadence === 'daily' ? planned : !done) || undefined} data-stat={quest.stat}>
                      <img src={pack.art.panels[quest.stat]} alt="" />
                      <div className="quest-line">
                        <h3>{quest.title}</h3>
                        <p>{quest.stat} {STAT_NAMES[quest.stat]} <b>+{quest.xp} XP</b>{done ? ' / done' : quest.steps && ` / ${state.stepsDone[quest.id]?.length ?? 0} of ${quest.steps.length} steps`}</p>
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
            </Window>
          );
        })}
      </div>
      {bossOpen !== undefined && <BossForm boss={bossOpen} done={bossOpen ? state.bossPartsDone : []} onSave={onBoss} onClose={() => setBossOpen(undefined)} />}
      {open !== undefined && <QuestForm quest={open} done={open ? state.stepsDone[open.id] : undefined} onSave={onSave} onClose={() => setOpen(undefined)} />}
    </>
  );
}
