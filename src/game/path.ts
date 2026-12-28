import type { Boss, GameState, Quest } from './types';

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

/** Something to do, by its place in the game. */
export type Task =
  | { kind: 'quest'; id: string }
  | { kind: 'step'; id: string; step: number }
  | { kind: 'boss'; id: string; part: number };

export function taskOf(next: NextStep): Task {
  if (next.kind === 'boss') return { kind: 'boss', id: next.boss.id, part: next.part };
  return next.kind === 'step' ? { kind: 'step', id: next.quest.id, step: next.step } : { kind: 'quest', id: next.quest.id };
}
