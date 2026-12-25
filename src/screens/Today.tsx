import { type CSSProperties, type MouseEvent, useMemo, useState } from 'react';
import type { ArcPack } from '../arcs/contract';
import { BossArena } from '../boss/BossArena';
import { addDays } from '../game/dates';
import { derive, withBonus } from '../game/derive';
import { ARC_FROM_LEVEL, levelProgress } from '../game/levels';
import { type Cadence, type Content, type GameEvent, type GameState, type Quest, STATS } from '../game/types';
import { ROW_SCENE, sceneArea } from './area';
import { Icon } from './icons';
import { CADENCE_NAMES, STAT_NAMES } from './names';
import { Switch } from './Switch';
import { Window } from './Window';

interface Props {
  state: GameState;
  content: Content;
  events: GameEvent[];
  today: string;
  pack: ArcPack;
  still: boolean;
  onFinish(quest: Quest, date: string, area: DOMRect): void;
  onBreak(part: number, date: string, area: DOMRect): void;
}

export function Today(props: Props) {
  const { state, content, events, today, pack, still } = props;
  const [late, setLate] = useState(false);
  const date = late ? addDays(today, -1) : today;
  const day = useMemo(() => (late ? derive(events, date) : state), [late, events, date, state]);

  const daily = state.plan.flatMap((id) => content.quests.find((q) => q.id === id) ?? []);
  const inked = daily.filter((q) => day.done.includes(q.id)).length;
  const groups: [Cadence, Quest[]][] = [
    ['daily', daily],
    ['weekly', content.quests.filter((q) => q.cadence === 'weekly')],
    ['milestone', content.quests.filter((q) => q.cadence === 'milestone' && !state.done.includes(q.id))],
  ];
  const row = (quest: Quest) => (
    <QuestRow
      key={quest.id} quest={quest} done={day.done.includes(quest.id)} xp={withBonus(quest.xp, day.streak.bonusPct)}
      onFinish={(e) => props.onFinish(quest, date, sceneArea(e.currentTarget, ROW_SCENE))}
    />
  );

  return (
    <div className="today">
      <h1 className="tagline">{pack.tagline.map((line) => <span key={line}>{line} </span>)}</h1>
      <Status state={state} name={content.playerName} />
      <Window id="quest-title" title="Quests" icon="quests" className="quests" note={<p className="win-note"><b>{inked}</b> / {daily.length} daily done</p>}>
        <div className="quest-tools">
          <Switch label="Log quests for" options={['Today', 'Yesterday']} value={late ? 'Yesterday' : 'Today'} onChange={(v) => setLate(v === 'Yesterday')} />
          <a className="text-button" href="#quests">Change quests</a>
        </div>
        {groups.map(([cadence, quests]) => (cadence === 'daily' || quests.length > 0) && (
          <div key={cadence} className="quest-group">
            <p className="group" id={`today-${cadence}`}>{CADENCE_NAMES[cadence]}</p>
            {quests.length > 0
              ? <ol className="quest-list" aria-labelledby={`today-${cadence}`}>{quests.map(row)}</ol>
              : <p className="empty">No quests for today. Use “Change quests” to add or choose some.</p>}
          </div>
        ))}
      </Window>
      {content.boss && (
        <BossArena
          boss={content.boss} done={state.bossPartsDone} xp={withBonus(content.boss.xp, day.streak.bonusPct)} still={still}
          onBreak={(part, area) => props.onBreak(part, date, area)}
        />
      )}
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

interface RowProps { quest: Quest; done: boolean; xp: number; onFinish(e: MouseEvent<HTMLElement>): void }

function QuestRow({ quest, done, xp, onFinish }: RowProps) {
  return (
    <li className="quest" data-panel data-stat={quest.stat} data-done={done || undefined}>
      <span className="quest-box" aria-hidden="true">{done && <Icon name="check" />}</span>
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
