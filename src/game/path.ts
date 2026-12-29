import type { Boss, GameState, Quest, Stat } from './types';

/** The one thing to do now for the goal. */
export type NextStep =
  | { kind: 'step'; title: string; quest: Quest; step: number }
  /** A chapter that is not cut into steps. */
  | { kind: 'chapter'; title: string; quest: Quest }
  | { kind: 'boss'; title: string; boss: Boss; part: number };

/** The chapters in order, also the finished ones. */
export const chaptersOf = (s: GameState): Quest[] => s.content?.quests.filter((q) => q.cadence === 'milestone') ?? [];

/** The chapters come first, in order. The boss is the end of the path. `null` when nothing is left. */
export function nextStep(s: GameState): NextStep | null {
  const quest = chaptersOf(s).find((q) => !s.done.includes(q.id));
  if (quest) {
    const step = quest.steps?.findIndex((_, i) => !s.stepsDone[quest.id]?.includes(i)) ?? -1;
    return step < 0 ? { kind: 'chapter', title: quest.title, quest } : { kind: 'step', title: quest.steps![step]!, quest, step };
  }
  const boss = s.content?.boss;
  const part = boss?.parts.findIndex((_, i) => !s.bossPartsDone.includes(i)) ?? -1;
  return boss && part >= 0 ? { kind: 'boss', title: boss.parts[part]!, boss, part } : null;
}

/** Something to do, by its place in the game. A focus session keeps it on the device, so it holds no text. */
export type Task =
  | { kind: 'quest'; id: string }
  | { kind: 'step'; id: string; step: number }
  | { kind: 'boss'; id: string; part: number };

export function taskOf(next: NextStep): Task {
  if (next.kind === 'boss') return { kind: 'boss', id: next.boss.id, part: next.part };
  return next.kind === 'step' ? { kind: 'step', id: next.quest.id, step: next.step } : { kind: 'quest', id: next.quest.id };
}

/** The words of a task, or `null` when it is done or gone. `goal` is what it belongs to. */
export function openTask(s: GameState, task: Task): { title: string; goal: string | null; stat: Stat } | null {
  if (task.kind === 'boss') {
    const boss = s.content?.boss;
    const title = boss?.id === task.id && !s.bossPartsDone.includes(task.part) ? boss.parts[task.part] : undefined;
    return boss && title ? { title, goal: boss.title, stat: boss.stat } : null;
  }
  const quest = s.content?.quests.find((q) => q.id === task.id);
  if (!quest || s.done.includes(quest.id)) return null;
  if (task.kind === 'quest') return quest.steps?.length ? null : { title: quest.title, goal: null, stat: quest.stat };
  const title = s.stepsDone[quest.id]?.includes(task.step) ? undefined : quest.steps?.[task.step];
  return title ? { title, goal: quest.title, stat: quest.stat } : null;
}
