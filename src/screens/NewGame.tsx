import { useState } from 'react';
import { SAMPLE } from '../data/sample';
import { BOSS_TITLE_MAX, GOAL_PAGES, type GoalDraft, type GoalPage, goalProblem, MAX_CHAPTERS, MAX_STEPS, NAME_MAX, TITLE_MAX } from '../game/actions';
import { PLAN_SIZE } from '../game/derive';
import { type Stat, STATS } from '../game/types';
import { Lines } from './Lines';
import { STAT_NAMES } from './names';
import { Switch } from './Switch';
import { Window } from './Window';

const HABITS = SAMPLE.quests.filter((q) => q.cadence === 'daily');
const EMPTY: GoalDraft = { name: '', goal: '', stat: 'INT', chapters: [], steps: [], habits: HABITS.slice(0, PLAN_SIZE).map((q) => q.id) };
const TITLES: Record<GoalPage, string> = {
  name: 'Who are you?',
  goal: 'What do you want to finish?',
  chapters: 'What are the big steps on the way?',
  steps: 'How does the first chapter start?',
  habits: 'What do you want to do most days?',
};

interface Props {
  /** Both give the reason when the game did not start. */
  onGoal(draft: GoalDraft): Promise<string | null>;
  onName(name: string): Promise<string | null>;
  onBack(): void;
}

/** Five short questions. The answers become the path of the game. */
export function NewGame({ onGoal, onName, onBack }: Props) {
  const [draft, setDraft] = useState(EMPTY);
  const [at, setAt] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const page = GOAL_PAGES[at]!;
  const last = at === GOAL_PAGES.length - 1;
  const change = (part: Partial<GoalDraft>) => {
    setDraft((old) => ({ ...old, ...part }));
    setProblem(null);
  };
  const go = (to: number) => {
    setProblem(null);
    if (to < 0) onBack();
    else setAt(to);
  };
  /** The page stays when the game did not start. When it did, this window is gone. */
  const begin = async (start: Promise<string | null>) => {
    setBusy(true);
    const reason = await start;
    setBusy(false);
    setProblem(reason);
  };
  const next = () => {
    const reason = goalProblem(draft, page);
    if (reason) setProblem(reason);
    else if (last) void begin(onGoal(draft));
    else go(at + 1);
  };
  const toggle = (id: string) => change({ habits: draft.habits.includes(id) ? draft.habits.filter((x) => x !== id) : [...draft.habits, id] });
  const firstChapter = draft.chapters.find((title) => title.trim())?.trim();
  return (
    <Window id="new-game" title="New game" icon="star" className="welcome-copy" note={<p className="win-note"><b>{at + 1}</b> / {GOAL_PAGES.length}</p>}>
      {/* A new page is a new form, so the focus goes to its first field. */}
      <form
        key={page} className="new-game" aria-describedby={problem ? 'new-game-problem' : undefined}
        ref={(form) => { form?.querySelector<HTMLInputElement>('input[type=text], input[type=checkbox]')?.focus(); }}
        onSubmit={(e) => { e.preventDefault(); next(); }}
      >
        <h2 className="next-task">{TITLES[page]}</h2>
        {page === 'name' && (
          <label className="field">
            <span>Your player name</span>
            <input type="text" autoComplete="off" maxLength={NAME_MAX} value={draft.name} onChange={(e) => change({ name: e.target.value })} />
          </label>
        )}
        {page === 'goal' && (
          <>
            <p>One goal is enough. It is the boss at the end of your path.</p>
            <label className="field">
              <span>Your goal</span>
              <input type="text" autoComplete="off" maxLength={BOSS_TITLE_MAX} placeholder="Run my first 10 km" value={draft.goal} onChange={(e) => change({ goal: e.target.value })} />
            </label>
            <Switch label="It trains" visible options={STATS} value={draft.stat} name={(stat: Stat) => `${stat} ${STAT_NAMES[stat]}`} onChange={(stat) => change({ stat })} />
          </>
        )}
        {page === 'chapters' && (
          <>
            <p>Each one is a chapter. Write 1 to {MAX_CHAPTERS}, in order. You can change them later.</p>
            <Lines
              legend="Chapters" name="Chapter" values={draft.chapters} least={3} most={MAX_CHAPTERS} maxLength={TITLE_MAX}
              examples={['Run 1 km without a stop', 'Run 5 km', 'Run 8 km']} onChange={(chapters) => change({ chapters })}
            />
          </>
        )}
        {page === 'steps' && (
          <>
            <p>Cut “{firstChapter}” into small steps. A good step takes less than an hour.</p>
            <Lines
              legend="Steps (you can skip this)" name="Step" values={draft.steps} least={3} most={MAX_STEPS} maxLength={TITLE_MAX}
              examples={['Find my running shoes', 'Choose a flat route', 'Walk it once']} onChange={(steps) => change({ steps })}
            />
          </>
        )}
        {page === 'habits' && (
          <>
            <p>The game picks up to {PLAN_SIZE} of these for each day. You can write your own later.</p>
            <ul className="habits">
              {HABITS.map((quest) => (
                <li key={quest.id} data-stat={quest.stat}>
                  <label className="check">
                    <input type="checkbox" checked={draft.habits.includes(quest.id)} onChange={() => toggle(quest.id)} />
                    <span>{quest.title}</span>
                  </label>
                </li>
              ))}
            </ul>
          </>
        )}
        {problem && <p id="new-game-problem" className="problem" role="alert">{problem}</p>}
        <div className="form-end">
          <button type="button" className="finish-small" onClick={() => go(at - 1)}>Back</button>
          <button type="submit" className="finish" disabled={busy}>{last ? 'Start my game' : 'Next'}</button>
        </div>
        {page === 'name' && (
          <div className="fast">
            <p>No time now?</p>
            <button type="button" className="text-button" disabled={busy} onClick={() => void begin(onName(draft.name))}>Start fast with example quests</button>
          </div>
        )}
      </form>
    </Window>
  );
}
