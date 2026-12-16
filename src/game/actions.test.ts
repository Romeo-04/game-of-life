import { expect, test } from 'vitest';
import { SAMPLE } from '../data/sample';
import { buyReward, claimBadge, finishBossPart, finishQuest, planDay, planRestDay, setContent, undo, undoAll, type Clock, type Result } from './actions';
import { derive } from './derive';
import type { GameEvent, GameState, Reward } from './types';

const clock = (today: string): Clock => ({ now: `${today}T09:00:00.000Z`, today, newId: () => 'new' });
const C = clock('2027-03-10');
const setUp: GameEvent = { id: 'c', occurredAt: '2027-03-01T08:00:00.000Z', localDate: '2027-03-01', type: 'content_set', content: SAMPLE };
const coins = (amount: number): GameState => ({ ...derive([setUp], C.today), coins: amount });
const start = coins(0);
const [read] = SAMPLE.quests as [(typeof SAMPLE.quests)[number]];
const reward = (price: number): Reward => ({ id: 'r', name: 'Treat', price });
const reason = (r: Result) => (r.ok ? 'accepted' : r.reason);

test('an accepted action makes an event with the time, the date and a copy of the quest', () => {
  expect(finishQuest(start, read, '2027-03-09', C)).toEqual({
    ok: true,
    event: { id: 'new', occurredAt: C.now, localDate: '2027-03-09', type: 'quest_done', quest: read },
  });
});

test('quests can be logged for today and yesterday only', () => {
  const when = (date: string) => reason(finishQuest(start, read, date, C));
  expect([when('2027-03-10'), when('2027-03-09')]).toEqual(['accepted', 'accepted']);
  expect([when('2027-03-08'), when('2027-03-11')]).toEqual(Array(2).fill('You can log for today or yesterday.'));
});

test('a quest that is done today is refused', () => {
  expect(reason(finishQuest({ ...start, done: ['read'] }, read, C.today, C))).toBe('This quest is already done.');
});

test('a reward needs enough coins', () => {
  expect(reason(buyReward(coins(400), reward(400), C))).toBe('accepted');
  expect(reason(buyReward(coins(340), reward(400), C))).toBe('You need 60 more coins.');
  expect(reason(buyReward(coins(-60), reward(50), C))).toBe('You need 110 more coins.');
  expect(reason(buyReward(coins(49), reward(50), C))).toBe('You need 1 more coin.');
});

test('rewards change only on the first day of a month', () => {
  const dearer = { ...SAMPLE, rewards: [reward(75)] };
  const on = (date: string, s = start, next = dearer) => reason(setContent(s, next, clock(date)));
  expect(on('2027-04-02')).toBe('Rewards can change only on the first day of a month.');
  expect(on('2027-04-01')).toBe('accepted');
  expect(on('2027-04-02', derive([], '2027-04-02'))).toBe('accepted');
  expect(on('2027-04-02', start, { ...SAMPLE, quests: [] })).toBe('accepted');
});

test('a boss part can be logged for today and yesterday only', () => {
  expect(finishBossPart(start, 0, '2027-03-09', C)).toMatchObject({ ok: true, event: { localDate: '2027-03-09' } });
  expect(reason(finishBossPart(start, 0, '2027-03-08', C))).toBe('You can log for today or yesterday.');
});

test('a rest day is at most one year away, so a typing error cannot spoil the backup', () => {
  expect(reason(planRestDay(start, '2028-03-09', C))).toBe('accepted');
  for (const wrong of ['2028-03-11', '20277-03-10', '+020277-03-10', '']) {
    expect(reason(planRestDay(start, wrong, C))).toBe('Plan a rest day for the next 12 months.');
  }
});

test('a rest day is planned for today or later', () => {
  expect(reason(planRestDay(start, '2027-03-09', C))).toBe('Plan a rest day for today or later.');
  expect(reason(planRestDay(start, '2027-03-10', C))).toBe('accepted');
});

test('a day has up to 3 planned quests', () => {
  expect(reason(planDay(start, ['a', 'b', 'c', 'd'], C))).toBe('Choose up to 3 quests.');
  expect(reason(planDay(start, ['a', 'b', 'c'], C))).toBe('accepted');
});

test('a boss part and a badge count once', () => {
  expect(reason(finishBossPart(start, 1, C.today, C))).toBe('accepted');
  expect(reason(finishBossPart({ ...start, bossPartsDone: [1] }, 1, C.today, C))).toBe('This part is already done.');
  expect(reason(finishBossPart(derive([], C.today), 0, C.today, C))).toBe('There is no boss yet.');
  expect(reason(claimBadge(start, SAMPLE.badges[0]!, C))).toBe('accepted');
  expect(reason(claimBadge({ ...start, badges: ['day-one'] }, SAMPLE.badges[0]!, C))).toBe('You have this badge already.');
});

test('undo points to the event it removes', () => {
  expect(undo('e1', C)).toMatchObject({ ok: true, event: { type: 'voided', targetId: 'e1' } });
});

test('undoAll undoes every event that is not kept or undone already', () => {
  let id = 0;
  const c: Clock = { ...C, newId: () => `undo-${(id += 1)}` };
  const list = ['a', 'b', 'c'].map((name): GameEvent => ({ ...setUp, id: name }));
  const undone: GameEvent = { ...setUp, id: 'd', type: 'voided', targetId: 'b' };
  const result = undoAll([...list, undone], [list[2]!], c);
  expect(result).toEqual([{ id: 'undo-1', occurredAt: C.now, localDate: C.today, type: 'voided', targetId: 'a' }]);
});
