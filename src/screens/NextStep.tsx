import type { CSSProperties, MouseEvent } from 'react';
import { withBonus } from '../game/derive';
import { chaptersOf, nextStep, type Task, taskOf } from '../game/path';
import type { BonusPct, GameState, Quest } from '../game/types';
import { sceneArea } from './area';
import { Icon } from './icons';
import { Window } from './Window';

interface Props {
  state: GameState;
  bonusPct: BonusPct;
  /** In the Yesterday view the player only logs, so there is no focus. */
  late: boolean;
  onDo(task: Task, area: DOMRect): void;
  onFocus(task: Task): void;
  /** Opens the form of a chapter that has no steps yet. */
  onCut(quest: Quest): void;
}

/** The one thing to do now. It leads the page, so the player does not have to choose. */
export function NextStep({ state, bonusPct, late, onDo, onFocus, onCut }: Props) {
  const next = nextStep(state);
  const chapters = chaptersOf(state);
  const boss = state.content?.boss;
  if (!next) {
    return (
      <Window id="next-title" title="Next step" icon="star" className="next">
        <p className="next-task">{boss ? 'You reached the end of this path.' : 'Choose one big goal.'}</p>
        <p className="next-pay">Pick the next goal and cut it into chapters. The game shows you each step here.</p>
        <a className="finish" href="#quests">Choose the next goal</a>
      </Window>
    );
  }
  const task = taskOf(next);
  const bossStep = next.kind === 'boss';
  const owner = bossStep ? next.boss : next.quest;
  const place = bossStep ? 'The boss' : `Chapter ${chapters.filter((q) => state.done.includes(q.id)).length + 1} of ${chapters.length}`;
  const parts = bossStep ? next.boss.parts : next.quest.steps ?? [];
  const done = bossStep ? state.bossPartsDone : state.stepsDone[owner.id] ?? [];
  const at = next.kind === 'boss' ? next.part : next.kind === 'step' ? next.step : -1;
  const goal = next.kind === 'chapter' ? boss && `On the way to: ${boss.title}` : owner.title;
  const finish = (e: MouseEvent<HTMLElement>) => onDo(task, sceneArea(e.currentTarget));
  return (
    <Window id="next-title" title="Next step" icon="star" className="next" panel note={<p className="win-note">{place}</p>}>
      <div data-stat={owner.stat} className="next-copy">
        {goal && <p className="next-goal">{goal}</p>}
        <h3 className="next-task">{next.title}</h3>
        {parts.length > 1 && (
          <div className="path-bar" role="img" aria-label={`${done.length} of ${parts.length} ${bossStep ? 'parts' : 'steps'} done`} style={{ '--count': parts.length } as CSSProperties}>
            {parts.map((part, i) => <i key={`${i} ${part}`} data-done={done.includes(i) || undefined} data-next={i === at || undefined} />)}
          </div>
        )}
        <p className="next-pay">
          {next.kind === 'chapter' ? 'Finish it for' : `The last ${bossStep ? 'part' : 'step'} pays`} <b>+{withBonus(owner.xp, bonusPct)} XP</b>
        </p>
      </div>
      <div className="next-end">
        {!late && <button type="button" className="finish" aria-label={`Start ${next.title}`} onClick={() => onFocus(task)}><Icon name="play" />Start</button>}
        <button type="button" className={late ? 'finish' : 'finish-small'} aria-label={bossStep ? `Finish the part ${next.title}` : `Finish ${next.title}`} onClick={finish}><Icon name="check" />Finish</button>
        {next.kind === 'chapter' && <button type="button" className="text-button" onClick={() => onCut(next.quest)}>Cut it into small steps</button>}
      </div>
    </Window>
  );
}
