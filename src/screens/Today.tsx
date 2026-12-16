import { type CSSProperties, type MouseEvent, useEffect, useMemo, useRef, useState } from 'react';
import type { ArcPack } from '../arcs/contract';
import { addDays } from '../game/dates';
import { derive, withBonus } from '../game/derive';
import { ARC_FROM_LEVEL, levelProgress } from '../game/levels';
import { type Boss, type Content, type GameEvent, type GameState, type Quest, type Stat, STATS } from '../game/types';

const STAT_NAMES: Record<Stat, string> = { INT: 'Mind', STR: 'Body', CHA: 'Social', WIS: 'Spirit' };
const PLAN_SIZE = 3;

interface Props {
  state: GameState;
  content: Content;
  events: GameEvent[];
  today: string;
  pack: ArcPack;
  still: boolean;
  onFinish(quest: Quest, date: string, area: DOMRect): void;
  onBreak(part: number, area: DOMRect): void;
  onPlan(questIds: string[]): void;
}

/** The panel around the button that was used. */
function areaOf(e: MouseEvent<HTMLElement>): DOMRect {
  return (e.currentTarget.closest('[data-panel]') ?? e.currentTarget).getBoundingClientRect();
}

export function Today(props: Props) {
  const { state, content, events, today, pack, still, onPlan } = props;
  const [late, setLate] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const date = late ? addDays(today, -1) : today;
  const day = useMemo(() => (late ? derive(events, date) : state), [late, events, date, state]);

  const daily = state.plan.flatMap((id) => content.quests.find((q) => q.id === id) ?? []);
  const inked = daily.filter((q) => day.done.includes(q.id)).length;
  const weekly = content.quests.filter((q) => q.cadence === 'weekly');
  const milestones = content.quests.filter((q) => q.cadence === 'milestone' && !state.done.includes(q.id));
  const finishProps = (quest: Quest) => ({
    quest,
    done: day.done.includes(quest.id),
    xp: withBonus(quest.xp, day.streak.bonusPct),
    onFinish: (e: MouseEvent<HTMLElement>) => props.onFinish(quest, date, areaOf(e)),
  });

  return (
    <>
      <Hero state={state} name={content.playerName} pack={pack} still={still} />
      <Stats state={state} />
      <section aria-labelledby="quest-title">
        <div className="section-title">
          <h2 id="quest-title">Ink your next move</h2>
          <fieldset className="day-switch">
            <legend className="sr-only">Log quests for</legend>
            {[false, true].map((value) => (
              <label key={String(value)}>
                <input type="radio" name="day" checked={late === value} onChange={() => setLate(value)} />
                <span>{value ? 'Yesterday' : 'Today'}</span>
              </label>
            ))}
          </fieldset>
          <span className="rule" />
          <button type="button" className="text-button" aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>Change quests</button>
          <span className="count">{inked} / {daily.length} inked</span>
        </div>
        {choosing && (
          <QuestPicker
            quests={content.quests.filter((q) => q.cadence === 'daily')}
            plan={state.plan}
            onSave={(ids) => { onPlan(ids); setChoosing(false); }}
          />
        )}
        <div className="quest-layout">
          <div className="daily">
            {daily.map((quest, i) => <QuestPanel key={quest.id} index={i + 1} pack={pack} {...finishProps(quest)} />)}
            {daily.length === 0 && <p className="empty">No quests for today. Use “Change quests” to choose up to {PLAN_SIZE}.</p>}
          </div>
          {(weekly.length > 0 || content.boss) && (
            <aside className="side" aria-label="Longer quests">
              {weekly.map((quest) => <SideQuest key={quest.id} label="Side story / weekly" {...finishProps(quest)} />)}
              {content.boss && <BossCard boss={content.boss} state={state} onBreak={props.onBreak} />}
            </aside>
          )}
        </div>
      </section>
      {milestones.length > 0 && (
        <section aria-labelledby="milestone-title">
          <div className="section-title"><h2 id="milestone-title">Turning points</h2><span className="rule" /></div>
          <div className="milestones">
            {milestones.map((quest) => <SideQuest key={quest.id} label="Once in the story" {...finishProps(quest)} />)}
          </div>
        </section>
      )}
    </>
  );
}

function Hero({ state, name, pack, still }: { state: GameState; name: string; pack: ArcPack; still: boolean }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (still || !layer.current) return;
    const controller = new AbortController();
    pack.ambient?.(layer.current, controller.signal);
    return () => controller.abort();
  }, [pack, still]);
  const volume = ARC_FROM_LEVEL.findIndex((arc) => arc.id === state.arc);
  return (
    <section className="hero" aria-label="Your story" style={{ '--focus': pack.focus.hero } as CSSProperties}>
      <div className="hero-panel"><img className="hero-art" src={pack.art.hero} alt="" /></div>
      <div ref={layer} className="hero-ambient" aria-hidden="true" />
      <div className="hero-copy">
        <p className="tag">Vol. {volume + 1} / {ARC_FROM_LEVEL[volume]!.name}</p>
        <h1>{pack.tagline.map((line) => <span key={line}>{line} </span>)}</h1>
        <p className="hero-note">No chosen ones. Just choices.</p>
      </div>
      <div className="player">
        <p><small>Player</small><strong>{name}</strong></p>
        <p className="total" role="img" aria-label={`Total level ${state.totalLevel}`}>
          <span>Total<br />level</span><b>{String(state.totalLevel).padStart(2, '0')}</b>
        </p>
      </div>
    </section>
  );
}

function Stats({ state }: { state: GameState }) {
  return (
    <section className="stats" aria-label="Stats">
      {STATS.map((stat) => {
        const xp = state.xp[stat];
        const { level, from, to } = levelProgress(xp);
        return (
          <div key={stat} className="stat" role="group" aria-label={`${stat}, ${STAT_NAMES[stat]}, level ${level}, ${xp} XP`}>
            <p className="stat-level"><small>Lv.</small>{level}</p>
            <div className="stat-text">
              <p className="stat-name">{stat} <small>{STAT_NAMES[stat]}</small></p>
              <p className="stat-xp">{xp} / {to} XP</p>
              <div className="meter"><i style={{ width: `${((xp - from) / (to - from)) * 100}%` }} /></div>
            </div>
          </div>
        );
      })}
    </section>
  );
}

interface FinishProps { quest: Quest; done: boolean; xp: number; onFinish(e: MouseEvent<HTMLElement>): void }

function FinishButton({ quest, done, onFinish, className }: FinishProps & { className: string }) {
  return (
    <button type="button" className={className} disabled={done} onClick={onFinish} aria-label={done ? `${quest.title} is done` : `Finish ${quest.title}`}>
      <span>{done ? 'Done' : 'Finish'}</span><span aria-hidden="true">{done ? '✓' : '↗'}</span>
    </button>
  );
}

function QuestPanel({ index, pack, ...props }: FinishProps & { index: number; pack: ArcPack }) {
  const { quest, done, xp } = props;
  return (
    <article className="quest" data-panel data-done={done || undefined}>
      <div className="quest-shell"><img src={pack.art.panels[quest.stat]} alt="" /></div>
      <span className="quest-index" aria-hidden="true">{String(index).padStart(2, '0')}</span>
      <span className="quest-stat">{quest.stat} / {STAT_NAMES[quest.stat]}</span>
      <div className="quest-copy">
        <h3>{quest.title}</h3>
        <p className="gain"><b>+{xp} XP</b> / +{xp} coins</p>
        <FinishButton {...props} className="finish" />
      </div>
    </article>
  );
}

function SideQuest({ label, ...props }: FinishProps & { label: string }) {
  const { quest, xp } = props;
  return (
    <article className="side-quest" data-panel>
      <p className="eyebrow">{label}</p>
      <h3>{quest.title}</h3>
      <div className="side-row">
        <p className="gain">{quest.stat} <b>+{xp} XP</b><br />+{xp} coins</p>
        <FinishButton {...props} className="finish-small" />
      </div>
    </article>
  );
}

function BossCard({ boss, state, onBreak }: { boss: Boss; state: GameState; onBreak: Props['onBreak'] }) {
  const done = state.bossPartsDone;
  const next = boss.parts.findIndex((_, i) => !done.includes(i));
  const xp = withBonus(boss.xp, state.streak.bonusPct);
  return (
    <article className="boss" data-panel>
      <p className="eyebrow">Boss / {next < 0 ? 'defeated' : 'in progress'}</p>
      <h3>{boss.title}</h3>
      <div className="boss-parts" aria-hidden="true">{boss.parts.map((part, i) => <i key={part} data-done={done.includes(i) || undefined} />)}</div>
      <p className="boss-meta"><span>{done.length} / {boss.parts.length} parts</span><span>{boss.stat} +{xp} XP</span></p>
      {next >= 0 && (
        <button type="button" className="finish-small" onClick={(e) => onBreak(next, areaOf(e))}>
          Break part {next + 1} of {boss.parts.length}: {boss.parts[next]}
        </button>
      )}
    </article>
  );
}

function QuestPicker({ quests, plan, onSave }: { quests: Quest[]; plan: string[]; onSave(ids: string[]): void }) {
  const [chosen, setChosen] = useState(plan);
  const toggle = (id: string) => setChosen(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
  return (
    <form className="picker" onSubmit={(e) => { e.preventDefault(); onSave(chosen); }}>
      <fieldset>
        <legend>Choose up to {PLAN_SIZE} daily quests</legend>
        {quests.map((q) => (
          <label key={q.id}>
            <input type="checkbox" checked={chosen.includes(q.id)} disabled={chosen.length >= PLAN_SIZE && !chosen.includes(q.id)} onChange={() => toggle(q.id)} />
            <span>{q.title}</span><small aria-hidden="true">{q.stat} +{q.xp}</small>
          </label>
        ))}
      </fieldset>
      <button type="submit" className="finish">Save quests</button>
    </form>
  );
}
