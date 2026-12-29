import { type CSSProperties, type MouseEvent, useMemo, useState } from 'react';
import type { ArcPack } from '../arcs/contract';
import { BossArena } from '../boss/BossArena';
import { addDays } from '../game/dates';
import { derive, withBonus } from '../game/derive';
import { ARC_FROM_LEVEL, levelProgress } from '../game/levels';
import type { QuestDraft } from '../game/actions';
import { chaptersOf, nextStep, type Task } from '../game/path';
import { type Content, type GameEvent, type GameState, type Quest, STATS } from '../game/types';
import { ROW_SCENE, sceneArea } from './area';
import { Icon } from './icons';
import { STAT_NAMES } from './names';
import { NextStep } from './NextStep';
import { QuestForm } from './QuestForm';
import { Switch } from './Switch';
import { Window } from './Window';

interface Props {
  state: GameState;
  content: Content;
  events: GameEvent[];
  today: string;
  pack: ArcPack;
  still: boolean;
  onDo(task: Task, date: string, area: DOMRect): void;
  onFocus(task: Task): void;
  /** Makes a later chapter the next one. */
  onFirst(quest: Quest): void;
  onSave(draft: QuestDraft): string | null;
}

export function Today(props: Props) {
  const { state, content, events, today, pack, still } = props;
  const [late, setLate] = useState(false);
  const date = late ? addDays(today, -1) : today;
  const day = useMemo(() => (late ? derive(events, date) : state), [late, events, date, state]);

  const [cut, setCut] = useState<Quest | null>(null);

  const daily = (late ? day : state).plan.flatMap((id) => content.quests.find((q) => q.id === id) ?? []);
  const inked = daily.filter((q) => day.done.includes(q.id)).length;
  const complete = daily.length > 0 && inked === daily.length;
  const weekly = content.quests.filter((q) => q.cadence === 'weekly');
  const next = nextStep(state);
  const later = chaptersOf(state).filter((q) => !state.done.includes(q.id) && !(next && next.kind !== 'boss' && next.quest.id === q.id));
  const row = (quest: Quest) => (
    <QuestRow
      key={quest.id} quest={quest} done={day.done.includes(quest.id)} xp={withBonus(quest.xp, day.streak.bonusPct)}
      onFinish={(e) => props.onDo({ kind: 'quest', id: quest.id }, date, sceneArea(e.currentTarget, ROW_SCENE))}
      onFocus={late ? undefined : () => props.onFocus({ kind: 'quest', id: quest.id })}
    />
  );

  return (
    <div className="today">
      <div className="lead-side">
        <h1 className="tagline">{pack.tagline.map((line) => <span key={line}>{line} </span>)}</h1>
        <NextStep
          state={state} bonusPct={day.streak.bonusPct} late={late}
          onDo={(task, area) => props.onDo(task, date, area)} onFocus={props.onFocus} onCut={setCut}
        />
      </div>
      <Status state={state} name={content.playerName} />
      <Window id="quest-title" title="Quests" icon="quests" className="quests" note={<p className="win-note"><b>{inked}</b> / {daily.length} daily done</p>}>
        <div className="quest-tools">
          <Switch label="Log quests for" options={['Today', 'Yesterday']} value={late ? 'Yesterday' : 'Today'} onChange={(v) => setLate(v === 'Yesterday')} />
          <a className="text-button" href="#quests">Change quests</a>
        </div>
        <p className="group" id="today-daily">Daily mission</p>
        {daily.length > 0
          ? <ol className="quest-list" aria-labelledby="today-daily">{daily.map(row)}</ol>
          : <p className="empty">No quests for today. Use “Change quests” to add or choose some.</p>}
        {complete && <p className="mission-done"><Icon name="crown" />Mission complete. {late ? 'Yesterday is logged.' : 'The next one comes tomorrow.'}</p>}
        {weekly.length > 0 && (
          <>
            <p className="group" id="today-weekly">Weekly</p>
            <ol className="quest-list" aria-labelledby="today-weekly">{weekly.map(row)}</ol>
          </>
        )}
        {later.length > 0 && (
          <details className="later">
            <summary>Later on your path ({later.length})</summary>
            <ol className="quest-list">
              {later.map((quest) => (
                <li key={quest.id} data-stat={quest.stat}>
                  <h3>{quest.title}</h3>
                  <button type="button" className="text-button" aria-label={`Do ${quest.title} now`} onClick={() => props.onFirst(quest)}>Do this now</button>
                </li>
              ))}
            </ol>
          </details>
        )}
      </Window>
      {content.boss && (
        <BossArena
          boss={content.boss} done={state.bossPartsDone} xp={withBonus(content.boss.xp, day.streak.bonusPct)} still={still}
          onBreak={(part, area) => props.onDo({ kind: 'boss', id: content.boss!.id, part }, date, area)}
        />
      )}
      {cut && <QuestForm quest={cut} done={state.stepsDone[cut.id]} onSave={props.onSave} onClose={() => setCut(null)} />}
    </div>
  );
}

function Status({ state, name }: { state: GameState; name: string }) {
  const index = ARC_FROM_LEVEL.findIndex((arc) => arc.id === state.arc);
  const arc = ARC_FROM_LEVEL[index]!;
  const next = ARC_FROM_LEVEL[index + 1];
  const part = next ? (state.totalLevel - arc.from) / (next.from - arc.from) : 1;
  return (
    <Window id="status-title" title="Status" icon="bolt" className="status">
      <div className="status-id">
        <p className="total" role="img" aria-label={`Total level ${state.totalLevel}`}><small>Level</small><b>{state.totalLevel}</b></p>
        <div className="status-name">
          <strong>{name}</strong>
          <p>Arc {index + 1} · {arc.name}</p>
        </div>
      </div>
      <section className="stats" aria-label="Stats">
        {STATS.map((stat) => {
          const xp = state.xp[stat];
          const { level, from, to } = levelProgress(xp);
          return (
            <div key={stat} className="stat" data-stat={stat} role="group" aria-label={`${stat}, ${STAT_NAMES[stat]}, level ${level}, ${xp} XP`}>
              <Icon name={stat} className="stat-icon" />
              <p className="stat-name">{stat} <small>{STAT_NAMES[stat]}</small></p>
              <p className="stat-level"><small>Lv</small>{level}</p>
              <div className="meter"><i style={{ '--part': (xp - from) / (to - from) } as CSSProperties} /></div>
              <p className="stat-xp">{xp} / {to} XP</p>
            </div>
          );
        })}
      </section>
      <div className="status-arc">
        <p>{next ? <>Next arc at level {next.from}: <b>{next.name}</b></> : <>The last arc: <b>{arc.name}</b></>}</p>
        <div className="meter"><i style={{ '--part': part } as CSSProperties} /></div>
      </div>
    </Window>
  );
}

interface RowProps { quest: Quest; done: boolean; xp: number; onFinish(e: MouseEvent<HTMLElement>): void; onFocus?(): void }

function QuestRow({ quest, done, xp, onFinish, onFocus }: RowProps) {
  return (
    <li className="quest" data-panel data-task={quest.id} data-stat={quest.stat} data-done={done || undefined}>
      {done || !onFocus
        ? <span className="quest-box" aria-hidden="true">{done && <Icon name="check" />}</span>
        : <button type="button" className="quest-start" aria-label={`Focus on ${quest.title}`} onClick={onFocus}><span className="quest-box"><Icon name="play" /></span></button>}
      <div className="quest-copy">
        <h3>{quest.title}</h3>
        <p className="quest-meta">
          <span className="quest-stat"><Icon name={quest.stat} />{quest.stat}</span>
          <span>+{xp} XP</span>
          <span className="quest-coins"><Icon name="coin" />+{xp}<span className="sr-only"> coins</span></span>
        </p>
      </div>
      <button type="button" className="finish" disabled={done} onClick={onFinish} aria-label={done ? `${quest.title} is done` : `Finish ${quest.title}`}>
        {done && <Icon name="check" />}{done ? 'Done' : 'Finish'}
      </button>
    </li>
  );
}
