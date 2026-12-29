import { expect, test } from 'vitest';
import { derive } from './derive';
import { nextStep, openTask, taskOf } from './path';
import type { Boss, Content, GameEvent, Quest } from './types';

const DAY = '2027-03-10';
let n = 0;
const base = () => ({ id: `e${String((n += 1)).padStart(3, '0')}`, localDate: DAY, occurredAt: `${DAY}T10:00:00.${String(n).padStart(3, '0')}Z` });
const chapter = (id: string, steps?: string[]): Quest => ({ id, title: `Chapter ${id}`, stat: 'INT', xp: 100, cadence: 'milestone', ...(steps && { steps }) });
const A = chapter('a', ['Read', 'Try']);
const B = chapter('b');
const BOSS: Boss = { id: 'boss', title: 'Ship it', stat: 'INT', xp: 500, parts: ['Plan', 'Build'] };
const start = (change: Partial<Content> = {}): GameEvent => ({ ...base(), type: 'content_set', content: { playerName: 'MIRA', quests: [A, B], boss: BOSS, rewards: [], badges: [], ...change } });
const step = (i: number, quest = A): GameEvent => ({ ...base(), type: 'step_done', quest, step: i });
const next = (events: GameEvent[]) => nextStep(derive(events, DAY));

test('the path goes through the steps, the chapters and then the boss', () => {
  const events = [start()];
  const seen: (string | undefined)[] = [];
  const then = (e: GameEvent) => { seen.push(next(events)?.title); events.push(e); };
  then(step(0));
  then(step(1));
  then({ ...base(), type: 'quest_done', quest: B });
  then({ ...base(), type: 'boss_part_done', boss: BOSS, part: 0 });
  then({ ...base(), type: 'boss_part_done', boss: BOSS, part: 1 });
  expect(seen).toEqual(['Read', 'Try', 'Chapter b', 'Plan', 'Build']);
  expect(next(events)).toBeNull();
});

test('a step that was done out of order is skipped', () => {
  expect(next([start(), step(1)])).toMatchObject({ kind: 'step', step: 0 });
});

test('a later chapter can come first', () => {
  expect(next([start(), { ...base(), type: 'quest_first', questId: 'b' }])).toMatchObject({ kind: 'chapter', title: 'Chapter b' });
});

test('a game with no chapters and no boss has no next step', () => {
  expect(next([start({ quests: [], boss: null })])).toBeNull();
  expect(nextStep(derive([], DAY))).toBeNull();
});

test('a task keeps its words until it is done or removed', () => {
  const s = derive([start()], DAY);
  const task = taskOf(nextStep(s)!);
  expect(task).toEqual({ kind: 'step', id: 'a', step: 0 });
  expect(openTask(s, task)).toEqual({ title: 'Read', goal: 'Chapter a', stat: 'INT' });
  expect(openTask(derive([start(), step(0)], DAY), task)).toBeNull();
  expect(openTask(derive([start({ quests: [B] })], DAY), task)).toBeNull();
  expect(openTask(s, { kind: 'quest', id: 'b' })).toEqual({ title: 'Chapter b', goal: null, stat: 'INT' });
  expect(openTask(s, { kind: 'boss', id: 'boss', part: 1 })).toEqual({ title: 'Build', goal: 'Ship it', stat: 'INT' });
  expect(openTask(s, { kind: 'boss', id: 'old', part: 1 })).toBeNull();
});
