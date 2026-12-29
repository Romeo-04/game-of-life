import { describe, expect, test } from 'vitest';
import { derive } from './derive';
import type { Badge, Boss, Content, GameEvent, Quest, Reward } from './types';

let n = 0;
const base = (localDate: string) => {
  n += 1;
  return { id: `e${String(n).padStart(4, '0')}`, localDate, occurredAt: `${localDate}T10:00:00.${String(n % 1000).padStart(3, '0')}Z` };
};
const READ: Quest = { id: 'read', title: 'Read 20 pages', stat: 'INT', xp: 20, cadence: 'daily' };
const quest = (date: string, change: Partial<Quest> = {}): GameEvent => ({ ...base(date), type: 'quest_done', quest: { ...READ, ...change } });
const milestone = (date: string, id: string, xp: number) => quest(date, { id, xp, cadence: 'milestone' });
const rest = (date: string): GameEvent => ({ ...base(date), type: 'rest_day' });
const buy = (date: string, price: number): GameEvent => ({ ...base(date), type: 'reward_bought', reward: { id: 'r', name: 'Treat', price } satisfies Reward });
const undo = (date: string, targetId: string): GameEvent => ({ ...base(date), type: 'voided', targetId });
const BOSS: Boss = { id: 'boss', title: 'Ship it', stat: 'INT', xp: 600, parts: ['a', 'b', 'c'] };
const bossPart = (date: string, part: number): GameEvent => ({ ...base(date), type: 'boss_part_done', boss: BOSS, part });
const BADGE: Badge = { id: 'first', name: 'First step', stat: 'CHA' };
const badge = (date: string): GameEvent => ({ ...base(date), type: 'badge_earned', badge: BADGE });
const daily = (id: string): Quest => ({ ...READ, id });
const content = (date: string, change: Partial<Content> = {}): GameEvent => ({
  ...base(date),
  type: 'content_set',
  content: { playerName: 'KAI ARDEN', quests: ['q1', 'q2', 'q3', 'q4'].map(daily), boss: BOSS, rewards: [], badges: [BADGE], ...change },
});
/** 1 March 2027 is a Monday. */
const day = (d: number) => `2027-03-${String(d).padStart(2, '0')}`;
const days = (from: number, to: number, change: Partial<Quest> = {}) =>
  Array.from({ length: to - from + 1 }, (_, i) => quest(day(from + i), change));
const xpOf = (events: GameEvent[], e: GameEvent, today = day(31)) => derive(events, today).awards[e.id]?.xp;

describe('levels and coins', () => {
  test('a new player starts at total level 4', () => {
    expect(derive([], day(1))).toMatchObject({
      levels: { INT: 1, STR: 1, CHA: 1, WIS: 1 }, totalLevel: 4, arc: 'draft', coins: 0, streak: { days: 0, bonusPct: 0 },
    });
  });

  test('XP raises the stat and gives the same number of coins', () => {
    const s = derive([milestone(day(1), 'm1', 435), milestone(day(1), 'm2', 15)], day(1));
    expect(s).toMatchObject({ xp: { INT: 450 }, levels: { INT: 4 }, totalLevel: 7, coins: 450 });
  });

  test('two offline purchases can bring the coins below 0', () => {
    expect(derive([milestone(day(1), 'm', 340), buy(day(1), 200), buy(day(1), 200)], day(1)).coins).toBe(-60);
  });

  test('a later change of the quest keeps the old XP', () => {
    const done = quest(day(1));
    const edited = content(day(2), { quests: [{ ...READ, xp: 99 }] });
    expect(xpOf([done, edited], done)).toBe(20);
  });
});

describe('streak', () => {
  test('day 7 gives 10% more, rounded down', () => {
    const week = days(1, 7, { xp: 15 });
    expect(week.map((e) => xpOf(week, e))).toEqual([15, 15, 15, 15, 15, 15, 16]);
  });

  test('the bonus grows on days 14 and 21 and then stays at 30%', () => {
    const month = days(1, 28);
    expect([13, 14, 20, 21, 28].map((d) => xpOf(month, month[d - 1]!))).toEqual([22, 24, 24, 26, 26]);
    expect(derive(month, day(28)).coins).toBe(month.reduce((sum, e) => sum + xpOf(month, e)!, 0));
  });

  test('after a missed day the streak stays, and the bonus is off for one day', () => {
    const events = [...days(1, 8), ...days(10, 11)];
    expect(derive(events, day(9)).streak).toEqual({ days: 8, bonusPct: 10 });
    expect(derive(events.slice(0, 8), day(10)).streak).toEqual({ days: 8, bonusPct: 0 });
    expect(events.slice(8).map((e) => xpOf(events, e))).toEqual([20, 22]);
    expect(derive(events, day(11)).streak).toEqual({ days: 10, bonusPct: 10 });
  });

  test('a planned rest day keeps the bonus and gives 10 WIS XP', () => {
    const events = [...days(1, 8), rest(day(9)), ...days(10, 11)];
    expect(events.slice(9).map((e) => xpOf(events, e))).toEqual([22, 22]);
    expect(derive(events, day(11))).toMatchObject({ xp: { WIS: 10 }, streak: { days: 10 } });
  });

  test('a rest day counts once, and only when its date arrives', () => {
    const events = [rest(day(5)), rest(day(5))];
    expect(derive(events, day(4)).xp.WIS).toBe(0);
    expect(derive(events, day(5)).xp.WIS).toBe(10);
  });
});

describe('repeats', () => {
  test('a daily quest counts once for each date', () => {
    const [first, second] = [quest(day(1)), quest(day(1))];
    const s = derive([first, second], day(1));
    expect(s).toMatchObject({ coins: 20, done: ['read'] });
    expect(s.awards).toHaveProperty(first.id);
    expect(s.awards).not.toHaveProperty(second.id);
    expect(derive([first, second], day(2)).done).toEqual([]);
  });

  test('a weekly quest opens again on Monday', () => {
    const weekly = { cadence: 'weekly' } as const;
    const events = [quest(day(2), weekly), quest(day(7), weekly), quest(day(8), weekly)];
    expect(events.map((e) => xpOf(events, e))).toEqual([20, undefined, 20]);
    expect(derive(events.slice(0, 1), day(7)).done).toEqual(['read']);
    expect(derive(events.slice(0, 1), day(8)).done).toEqual([]);
  });

  test('a repeat that does not count does not make the day active', () => {
    const weekly = { cadence: 'weekly' } as const;
    expect(derive([quest(day(2), weekly), quest(day(3), weekly)], day(3)).streak.days).toBe(1);
  });

  test('a milestone counts once', () => {
    expect(derive([milestone(day(1), 'm', 100), milestone(day(20), 'm', 100)], day(20)).coins).toBe(100);
  });

  test('a badge gives 50 XP once', () => {
    expect(derive([badge(day(1)), badge(day(2))], day(2))).toMatchObject({ xp: { CHA: 50 }, badges: ['first'] });
  });
});

test('the boss gives its XP when the last part is done', () => {
  const parts = [content(day(1)), bossPart(day(1), 0), bossPart(day(1), 2), bossPart(day(1), 2)];
  expect(derive(parts, day(1))).toMatchObject({ coins: 0, bossPartsDone: [0, 2], streak: { days: 1 } });
  expect(derive([...parts, bossPart(day(1), 1)], day(1))).toMatchObject({ coins: 600, bossPartsDone: [0, 1, 2] });
});

test('a boss pays once, also when it gets another part later', () => {
  const longer = { ...BOSS, parts: ['a', 'b', 'c', 'd'] };
  const won = [content(day(1)), ...[0, 1, 2].map((p) => bossPart(day(1), p)), content(day(2), { boss: longer })];
  expect(derive(won, day(2))).toMatchObject({ coins: 600, bossPartsDone: [0, 1, 2, 3] });
  const extra: GameEvent = { ...base(day(3)), type: 'boss_part_done', boss: longer, part: 3 };
  expect(derive([...won, extra], day(3)).coins).toBe(600);
});

test('a boss that loses its open parts is defeated and pays', () => {
  const shorter = { ...BOSS, parts: ['a', 'b'] };
  const edit = content(day(2), { boss: shorter });
  expect(derive([content(day(1)), bossPart(day(1), 0), bossPart(day(1), 1), edit], day(2))).toMatchObject({ coins: 600, bossPartsDone: [0, 1] });
  expect(derive([content(day(1)), bossPart(day(1), 0), bossPart(day(1), 2), edit], day(2))).toMatchObject({ coins: 0, bossPartsDone: [0] });
});

test('an undone quest can be done again', () => {
  const first = quest(day(1));
  const s = derive([first, undo(day(1), first.id)], day(1));
  expect(s).toMatchObject({ coins: 0, done: [], streak: { days: 0 } });
  expect(derive([first, undo(day(1), first.id), quest(day(1))], day(1)).coins).toBe(20);
});

test('the order in which events arrive does not matter', () => {
  const first = quest(day(3));
  const events = [content(day(1)), ...days(1, 2), first, undo(day(3), first.id), rest(day(4)), bossPart(day(5), 1), buy(day(5), 5), badge(day(6))];
  expect(derive(events.toReversed(), day(6))).toEqual(derive(events, day(6)));
});

describe('plan for today', () => {
  const plan = (date: string, questIds: string[]): GameEvent => ({ ...base(date), type: 'day_planned', questIds });

  test('without a plan it is the first 3 daily quests', () => {
    expect(derive([content(day(1))], day(1)).plan).toEqual(['q1', 'q2', 'q3']);
  });

  test('a choice counts for its own day and drops quests that no longer exist', () => {
    const events = [content(day(1)), plan(day(1), ['q4', 'q2']), plan(day(2), ['q4', 'gone'])];
    expect(derive(events, day(1)).plan).toEqual(['q4', 'q2']);
    expect(derive(events, day(2)).plan).toEqual(['q4']);
    expect(derive(events, day(3)).plan).toEqual(['q1', 'q2', 'q3']);
  });

  test('the quest that was left out is picked the next day', () => {
    const events = [content(day(1)), ...['q1', 'q2', 'q3'].map((id) => quest(day(1), { id }))];
    expect(derive(events, day(2)).plan).toEqual(['q1', 'q2', 'q4']);
    events.push(...['q1', 'q2', 'q4'].map((id) => quest(day(2), { id })));
    expect(derive(events, day(3)).plan).toEqual(['q1', 'q2', 'q3']);
  });

  test('a quest that was not done stays until it is done', () => {
    const events = [content(day(1)), quest(day(1), { id: 'q1' }), quest(day(1), { id: 'q3' }), quest(day(2), { id: 'q4' })];
    expect(derive(events, day(3)).plan).toEqual(['q1', 'q2', 'q3']);
  });

  test('the pick does not change while its quests are done or a new quest comes in', () => {
    const events = [content(day(1)), quest(day(2), { id: 'q1' }), quest(day(2), { id: 'q2' })];
    events.push({ ...base(day(2)), type: 'quest_set', quest: daily('q5') });
    expect(derive(events, day(2)).plan).toEqual(['q1', 'q2', 'q3']);
  });

  test('a quest that is logged for yesterday stays in the pick of today and counts from tomorrow', () => {
    const late: GameEvent = { ...base(day(1)), type: 'quest_done', quest: daily('q1'), late: true };
    const events = [content(day(1)), late];
    expect(derive(events, day(2))).toMatchObject({ plan: ['q1', 'q2', 'q3'], done: [] });
    expect(derive(events, day(3)).plan).toEqual(['q2', 'q3', 'q4']);
  });
});

test('a new player name changes only the name, and undo gives the old one back', () => {
  const list: GameEvent[] = [content(day(1)), quest(day(1), { id: 'q1' })];
  const named: GameEvent = { ...base(day(2)), type: 'player_named', name: 'MIRA VALE' };
  const old = derive(list, day(2));
  expect(derive([...list, named], day(2))).toEqual({ ...old, content: { ...old.content, playerName: 'MIRA VALE' } });
  expect(derive([...list, named, undo(day(2), named.id)], day(2))).toEqual(old);
  expect(derive([named], day(2)).content).toBeNull();
});

describe('quest changes', () => {
  const set = (date: string, quest: Quest): GameEvent => ({ ...base(date), type: 'quest_set', quest });
  const remove = (date: string, questId: string): GameEvent => ({ ...base(date), type: 'quest_removed', questId });
  const ids = (events: GameEvent[], today = day(31)) => derive(events, today).content?.quests.map((q) => q.id);
  const RUN: Quest = { id: 'run', title: 'Run', stat: 'STR', xp: 20, cadence: 'daily' };

  test('a quest is added, changed in place and removed', () => {
    const list = [content(day(1)), set(day(2), RUN)];
    expect(ids(list)).toEqual(['q1', 'q2', 'q3', 'q4', 'run']);
    list.push(set(day(3), { ...daily('q2'), title: 'New name' }), remove(day(3), 'q1'));
    expect(ids(list)).toEqual(['q2', 'q3', 'q4', 'run']);
    expect(derive(list, day(31)).content?.quests[0]?.title).toBe('New name');
  });

  test('undo takes back one change and keeps the later ones', () => {
    const [first, second] = [set(day(2), RUN), set(day(2), { ...RUN, id: 'swim' })];
    expect(ids([content(day(1)), first, second, undo(day(2), first.id)])).toEqual(['q1', 'q2', 'q3', 'q4', 'swim']);
    const gone = remove(day(2), 'q1');
    expect(ids([content(day(1)), gone, undo(day(2), gone.id)])).toEqual(['q1', 'q2', 'q3', 'q4']);
  });

  test('an import replaces earlier changes, and the imported content itself stays as it was', () => {
    const imported = content(day(3));
    expect(ids([content(day(1)), set(day(2), RUN), imported, remove(day(4), 'q1')])).toEqual(['q2', 'q3', 'q4']);
    expect(imported.type === 'content_set' && imported.content.quests.length).toBe(4);
  });

  test('a change without a game does nothing', () => {
    expect(derive([set(day(1), RUN)], day(1)).content).toBeNull();
  });

  test('removing a finished quest keeps its XP and takes it off the plan', () => {
    const s = derive([content(day(1)), quest(day(2), { id: 'q1' }), remove(day(2), 'q1')], day(2));
    expect(s).toMatchObject({ xp: { INT: 20 }, coins: 20, plan: ['q2', 'q3', 'q4'] });
  });

  test('a finished one-time quest that becomes daily opens again the next day', () => {
    const once: Quest = { ...RUN, cadence: 'milestone' };
    const list = [content(day(1)), set(day(1), once), quest(day(2), once), set(day(2), RUN)];
    expect(derive(list, day(2)).done).toEqual(['run']);
    expect(derive(list, day(3)).done).toEqual([]);
  });
});

describe('boss changes', () => {
  const set = (date: string, boss: Boss): GameEvent => ({ ...base(date), type: 'boss_set', boss });
  const won = [content(day(1)), ...[0, 1, 2].map((p) => bossPart(day(1), p))];
  const NEXT: Boss = { id: 'next', title: 'Run a race', stat: 'STR', xp: 500, parts: ['5 km', '10 km'] };

  test('the next boss starts with no broken part and pays its own XP', () => {
    const list = [...won, set(day(2), NEXT)];
    expect(derive(list, day(2))).toMatchObject({ coins: 600, bossPartsDone: [], content: { boss: NEXT } });
    const hits = [0, 1].map((part): GameEvent => ({ ...base(day(3)), type: 'boss_part_done', boss: NEXT, part }));
    expect(derive([...list, ...hits], day(3))).toMatchObject({ coins: 1100, xp: { INT: 600, STR: 500 }, bossPartsDone: [0, 1] });
  });

  test('an edit keeps the broken parts, and undo gives the old boss back', () => {
    const edit = set(day(2), { ...BOSS, title: 'Ship it now' });
    const list = [content(day(1)), bossPart(day(1), 0), edit];
    expect(derive(list, day(2))).toMatchObject({ bossPartsDone: [0], content: { boss: { title: 'Ship it now' } } });
    expect(derive([...list, undo(day(2), edit.id)], day(2)).content?.boss).toEqual(BOSS);
  });

  test('an edit on one device can meet the last open hit on another device', () => {
    const list = [content(day(1)), ...[0, 1].map((p) => bossPart(day(1), p)), set(day(2), { ...BOSS, parts: ['a', 'b'] })];
    expect(derive(list, day(2))).toMatchObject({ coins: 600, bossPartsDone: [0, 1] });
  });

  test('a boss without a game does nothing', () => {
    expect(derive([set(day(1), NEXT)], day(1)).content).toBeNull();
  });
});

describe('reward changes', () => {
  const OWN: Reward[] = [{ id: 'walk', name: 'Long walk', price: 30 }];
  const set = (date: string, rewards: Reward[]): GameEvent => ({ ...base(date), type: 'rewards_set', rewards });

  test('a change replaces all rewards and keeps the coins that were spent', () => {
    const list = [content(day(1)), milestone(day(1), 'm', 100), buy(day(1), 40), set(day(2), OWN)];
    expect(derive(list, day(2))).toMatchObject({ coins: 60, content: { rewards: OWN, playerName: 'KAI ARDEN' } });
  });

  test('undo gives the old rewards back', () => {
    const change = set(day(2), OWN);
    const before = derive([content(day(1))], day(2)).content?.rewards;
    expect(derive([content(day(1)), change, undo(day(2), change.id)], day(2)).content?.rewards).toEqual(before);
  });
});

describe('badge changes', () => {
  const OWN: Badge[] = [{ id: 'early', name: 'Early bird', stat: 'STR' }];
  const set = (date: string, badges: Badge[]): GameEvent => ({ ...base(date), type: 'badges_set', badges });

  test('a change replaces all badges and keeps the XP of a badge that was earned', () => {
    const list = [content(day(1), { badges: [BADGE] }), badge(day(1)), set(day(2), OWN)];
    expect(derive(list, day(2))).toMatchObject({ xp: { CHA: 50 }, badges: ['first'], content: { badges: OWN } });
  });

  test('a new badge pays once, and undo gives the old badges back', () => {
    const change = set(day(2), OWN);
    const claim: GameEvent = { ...base(day(2)), type: 'badge_earned', badge: OWN[0]! };
    expect(derive([content(day(1)), change, claim, { ...claim, id: 'again' }], day(2)).xp.STR).toBe(50);
    const before = derive([content(day(1))], day(2)).content?.badges;
    expect(derive([content(day(1)), change, undo(day(2), change.id)], day(2)).content?.badges).toEqual(before);
  });
});

describe('chapters with steps', () => {
  const GUIDE: Quest = { id: 'guide', title: 'Write a guide', stat: 'CHA', xp: 200, cadence: 'milestone', steps: ['Outline', 'Draft', 'Publish'] };
  const step = (date: string, i: number, from: Quest = GUIDE): GameEvent => ({ ...base(date), type: 'step_done', quest: from, step: i });
  const set = (date: string, next: Quest): GameEvent => ({ ...base(date), type: 'quest_set', quest: next });
  const start = () => content(day(1), { quests: [GUIDE] });

  test('the last step pays the chapter once', () => {
    const events = [start(), step(day(1), 0), step(day(1), 1)];
    expect(derive(events, day(1))).toMatchObject({ coins: 0, done: [], stepsDone: { guide: [0, 1] } });
    events.push(step(day(2), 2), step(day(2), 2), step(day(3), 0));
    expect(derive(events, day(3))).toMatchObject({ xp: { CHA: 200 }, coins: 200, done: ['guide'], stepsDone: { guide: [0, 1, 2] } });
  });

  test('a chapter that another device finished whole does not pay again', () => {
    const events = [start(), step(day(1), 0), quest(day(1), GUIDE), step(day(1), 1), step(day(1), 2)];
    expect(derive(events, day(1))).toMatchObject({ coins: 200, done: ['guide'] });
  });

  test('a step counts as activity for the streak, and the chapter gets the bonus of its day', () => {
    const events = [content(day(1), { quests: [GUIDE] }), ...days(1, 6, { cadence: 'daily', xp: 10 }), step(day(7), 0), step(day(7), 1), step(day(7), 2)];
    expect(derive(events, day(7))).toMatchObject({ streak: { days: 7, bonusPct: 10 }, xp: { CHA: 220 } });
  });

  test('an undo opens the step and takes the XP of the chapter back', () => {
    const last = step(day(1), 2);
    const events = [start(), step(day(1), 0), step(day(1), 1), last, undo(day(1), last.id)];
    expect(derive(events, day(1))).toMatchObject({ coins: 0, done: [], stepsDone: { guide: [0, 1] } });
  });

  test('an edit that leaves no open step finishes the chapter', () => {
    const events = [start(), step(day(1), 0), step(day(1), 1), set(day(2), { ...GUIDE, steps: ['Outline', 'Draft'] })];
    expect(derive(events, day(2))).toMatchObject({ coins: 200, done: ['guide'], stepsDone: { guide: [0, 1] } });
  });

  test('a chapter moves to the front, and undo puts it back', () => {
    const set = content(day(1));
    const first: GameEvent = { ...base(day(1)), type: 'quest_first', questId: 'q3' };
    const ids = (events: GameEvent[]) => derive(events, day(1)).content?.quests.map((q) => q.id);
    expect(ids([set, first])).toEqual(['q3', 'q1', 'q2', 'q4']);
    expect(ids([set, first, undo(day(1), first.id)])).toEqual(['q1', 'q2', 'q3', 'q4']);
    expect(ids([set, { ...first, questId: 'gone' }])).toEqual(['q1', 'q2', 'q3', 'q4']);
  });
});
