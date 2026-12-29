import { describe, expect, test } from 'vitest';
import { SAMPLE } from '../data/sample';
import { buyReward, chapterFirst, claimBadge, finishBossPart, finishQuest, finishStep, type GoalDraft, goalProblem, namePlayer, planDay, planRestDay, removeQuest, saveBadges, saveBoss, saveQuest, saveRewards, setContent, startGame, startGoal, undo, undoAll, type Clock, type Result } from './actions';
import { derive } from './derive';
import type { Cadence, GameEvent, GameState, Quest, Reward } from './types';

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
    event: { id: 'new', occurredAt: C.now, localDate: '2027-03-09', type: 'quest_done', quest: read, late: true },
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

const draft = { title: 'Paint for ten minutes', stat: 'WIS', xp: 10, cadence: 'daily' } as const;

test('a new quest gets its own id and a clean title', () => {
  expect(saveQuest(start, { ...draft, title: '  Paint   for ten minutes ' }, C)).toMatchObject({ ok: true, event: { type: 'quest_set', quest: { ...draft, id: 'new' } } });
});

test('an edited quest keeps its id', () => {
  expect(saveQuest(start, { ...read, title: 'Read 30 pages' }, C)).toMatchObject({ ok: true, event: { type: 'quest_set', quest: { ...read, title: 'Read 30 pages' } } });
  expect(reason(saveQuest(start, { ...draft, id: 'gone' }, C))).toBe('This quest was removed.');
});

test('a quest needs a title of at most 60 characters', () => {
  expect(reason(saveQuest(start, { ...draft, title: '   ' }, C))).toBe('Write a name for the quest.');
  expect(reason(saveQuest(start, { ...draft, title: 'x'.repeat(61) }, C))).toBe('Use at most 60 characters for the name.');
  expect(reason(saveQuest(start, { ...draft, title: 'x'.repeat(60) }, C))).toBe('accepted');
});

test('a quest gives one of the fixed XP sizes for how often it repeats', () => {
  const size = (cadence: Cadence, xp: number) => reason(saveQuest(start, { ...draft, cadence, xp }, C));
  const ok = [size('daily', 10), size('daily', 25), size('weekly', 150), size('milestone', 100), size('milestone', 300)];
  expect(ok).toEqual(Array(5).fill('accepted'));
  const wrong = [size('daily', 150), size('daily', 11), size('weekly', 25), size('milestone', 500)];
  expect(wrong).toEqual(Array(4).fill('Choose one of the XP sizes.'));
});

test('an imported quest can keep its own XP size until it repeats in another way', () => {
  const odd = { ...read, xp: 40 };
  const s: GameState = { ...start, content: { ...SAMPLE, quests: [odd] } };
  expect(reason(saveQuest(s, { ...odd, title: 'Read more' }, C))).toBe('accepted');
  expect(reason(saveQuest(s, { ...odd, cadence: 'weekly' }, C))).toBe('Choose one of the XP sizes.');
});

test('a quest can be removed once', () => {
  expect(removeQuest(start, 'read', C)).toMatchObject({ ok: true, event: { type: 'quest_removed', questId: 'read' } });
  expect(reason(removeQuest(start, 'gone', C))).toBe('This quest was removed.');
});

test('quests need a game first', () => {
  const none = derive([], C.today);
  expect(reason(saveQuest(none, draft, C))).toBe('Start a game first.');
});

test('an own game starts with the given content and a clean name', () => {
  expect(startGame('  Mira   Vale ', SAMPLE, C)).toMatchObject({ ok: true, event: { type: 'content_set', content: { ...SAMPLE, playerName: 'Mira Vale' } } });
});

test('a player can change the name in a game', () => {
  expect(namePlayer(start, ' Mira ', C)).toMatchObject({ ok: true, event: { type: 'player_named', name: 'Mira' } });
  expect(reason(namePlayer(derive([], C.today), 'Mira', C))).toBe('Start a game first.');
});

test.each([
  ['  ', 'Write a player name.'],
  ['x'.repeat(25), 'Use at most 24 characters for the name.'],
  ['x'.repeat(24), 'accepted'],
])('the player name "%s" gives: %s', (name, answer) => {
  expect(reason(startGame(name, SAMPLE, C))).toBe(answer);
  expect(reason(namePlayer(start, name, C))).toBe(answer);
});

const boss = SAMPLE.boss!;
const { id: _id, ...newBoss } = { ...boss, title: 'Run a Marathon', stat: 'STR' as const, parts: ['5 km', '10 km', 'Race day'] };
const bossGame = (...done: number[]): GameState => ({ ...start, bossPartsDone: done });
const beatenGame = bossGame(0, 1, 2, 3, 4);

test('a new boss comes when the last one is defeated, or when there is none', () => {
  const made = { ok: true, event: { type: 'boss_set', boss: { ...newBoss, id: 'new' } } };
  const messy = { ...newBoss, title: ' Run  a Marathon ', parts: ['5 km', '', ' 10  km ', 'Race day', ' '] };
  expect(saveBoss(beatenGame, messy, C)).toMatchObject(made);
  expect(saveBoss({ ...start, content: { ...SAMPLE, boss: null } }, newBoss, C)).toMatchObject(made);
  expect(reason(saveBoss(bossGame(0, 1), newBoss, C))).toBe('Defeat the boss you have first.');
  expect(reason(saveBoss(derive([], C.today), newBoss, C))).toBe('Start a game first.');
});

test('an edited boss keeps its id, and a defeated or replaced boss cannot change', () => {
  expect(saveBoss(start, { ...boss, title: 'Ship it' }, C)).toMatchObject({ ok: true, event: { type: 'boss_set', boss: { ...boss, title: 'Ship it' } } });
  expect(reason(saveBoss(beatenGame, boss, C))).toBe('This boss is defeated. Choose the next one.');
  expect(reason(saveBoss(start, { ...boss, id: 'old' }, C))).toBe('This boss was replaced.');
});

test('a broken part stays in its place, and an edit cannot defeat the boss', () => {
  const edit = (parts: string[]) => reason(saveBoss(bossGame(0, 1), { ...boss, parts }, C));
  expect(edit(['Plan', 'Build', 'Launch'])).toBe('accepted');
  expect(edit(['Plan', 'Make', 'Launch'])).toBe('A broken part cannot change.');
  expect(edit(['', 'Build', 'Launch'])).toBe('A broken part cannot change.');
  expect(edit(['Plan', 'Build'])).toBe('Leave at least one part to break.');
  const loose = { ...boss, parts: ['Plan  it ', 'Build', 'Ship'] };
  expect(reason(saveBoss({ ...bossGame(0), content: { ...SAMPLE, boss: loose } }, loose, C))).toBe('accepted');
});

test.each([
  [{ title: ' ' }, 'Write a name for the boss.'],
  [{ title: 'x'.repeat(41) }, 'Use at most 40 characters for the name.'],
  [{ parts: ['One', ' '] }, 'Write at least 2 parts.'],
  [{ parts: ['1', '2', '3', '4', '5', '6'] }, 'Use at most 5 parts.'],
  [{ parts: ['One', 'x'.repeat(21)] }, 'Use at most 20 characters for a part.'],
  [{ parts: ['One', 'one'] }, 'Give each part its own name.'],
  [{ xp: 300 }, 'Choose one of the XP sizes.'],
])('a boss with %j is refused', (change, text) => {
  expect(reason(saveBoss(beatenGame, { ...newBoss, ...change }, C))).toBe(text);
});

test('an imported boss can keep its own XP size and its longer list of parts', () => {
  const odd = { ...boss, xp: 550, parts: ['1', '2', '3', '4', '5', '6'] };
  const s: GameState = { ...start, content: { ...SAMPLE, boss: odd } };
  expect(reason(saveBoss(s, { ...odd, title: 'Ship it' }, C))).toBe('accepted');
  expect(reason(saveBoss(s, { ...odd, parts: [...odd.parts, '7'] }, C))).toBe('Use at most 6 parts.');
});

describe('the player sets the rewards', () => {
  let n = 0;
  const C1: Clock = { ...clock('2027-04-01'), newId: () => `new-${(n += 1)}` };
  const own = (...rows: [string, number][]) => rows.map(([name, price]) => ({ name, price }));
  const kept = SAMPLE.rewards.map((r) => ({ ...r }));
  const save = (drafts: Parameters<typeof saveRewards>[1], anyDay = false, c = C1) => saveRewards(start, drafts, anyDay, c);

  test('on the first day of a month the whole list changes in one event, and a kept reward keeps its id', () => {
    n = 0;
    const drafts = [{ ...kept[0]!, price: 60 }, ...own(['  Long   walk ', 25])];
    expect(save(drafts)).toEqual({ ok: true, event: { id: 'new-2', occurredAt: C1.now, localDate: '2027-04-01', type: 'rewards_set', rewards: [{ id: 'coffee', name: 'Coffee treat', price: 60 }, { id: 'new-1', name: 'Long walk', price: 25 }] } });
  });

  test('on another day the rewards change only while they are not the own ones yet', () => {
    expect(reason(save(own(['Book', 300]), false, C))).toBe('Rewards can change only on the first day of a month.');
    expect(reason(save(own(['Book', 300]), true, C))).toBe('accepted');
  });

  test('empty lines are left out, and the list can be empty', () => {
    expect(save([...own(['Book', 300]), { name: ' ', price: Number.NaN }])).toMatchObject({ ok: true, event: { rewards: [{ name: 'Book', price: 300 }] } });
    expect(save([])).toMatchObject({ ok: true, event: { rewards: [] } });
  });

  test.each([
    [own(['', 50]), 'Write a name for each reward.'],
    [own(['Book', Number.NaN]), 'Give each reward a whole price from 1 to 99,999 coins.'],
    [own(['Book', 0]), 'Give each reward a whole price from 1 to 99,999 coins.'],
    [own(['Book', 12.5]), 'Give each reward a whole price from 1 to 99,999 coins.'],
    [own(['Book', 100_000]), 'Give each reward a whole price from 1 to 99,999 coins.'],
    [own(['x'.repeat(41), 50]), 'Use at most 40 characters for a reward.'],
    [own(['Book', 50], [' book ', 60]), 'Each reward needs its own name.'],
    [own(...Array.from({ length: 11 }, (_, i): [string, number] => [`R${i}`, 10])), 'Use at most 10 rewards.'],
    [kept, 'Nothing changed.'],
  ])('a list is refused when it breaks a rule (%#)', (drafts, why) => {
    expect(reason(save(drafts))).toBe(why);
  });

  test('rewards need a game first', () => {
    expect(reason(saveRewards(derive([], C1.today), own(['Book', 300]), true, C1))).toBe('Start a game first.');
  });
});

describe('the player sets the badges', () => {
  let n = 0;
  const C1: Clock = { ...clock('2027-03-10'), newId: () => `new-${(n += 1)}` };
  const kept = SAMPLE.badges.map((b) => ({ ...b }));
  const earned = { ...start, badges: ['day-one'] };
  const save = (drafts: Parameters<typeof saveBadges>[1], s = start) => saveBadges(s, drafts, C1);

  test('the whole list changes in one event on any day, and a kept badge keeps its id', () => {
    n = 0;
    const drafts = [{ ...kept[0]!, name: 'First Day' }, { name: '  Early   bird ', stat: 'STR' as const }];
    expect(save(drafts)).toEqual({ ok: true, event: { id: 'new-2', occurredAt: C1.now, localDate: C1.today, type: 'badges_set', badges: [{ id: 'day-one', name: 'First Day', stat: 'WIS' }, { id: 'new-1', name: 'Early bird', stat: 'STR' }] } });
  });

  test('empty lines are left out, and the list can be empty', () => {
    expect(save([kept[0]!, { name: ' ', stat: 'INT' }])).toMatchObject({ ok: true, event: { badges: [kept[0]] } });
    expect(save([])).toMatchObject({ ok: true, event: { badges: [] } });
  });

  test('an earned badge stays as it is', () => {
    expect(reason(save(kept.slice(1), earned))).toBe('An earned badge cannot change.');
    expect(reason(save([{ ...kept[0]!, name: 'Day Two' }, ...kept.slice(1)], earned))).toBe('An earned badge cannot change.');
    expect(reason(save([{ ...kept[0]!, stat: 'INT' }, ...kept.slice(1)], earned))).toBe('An earned badge cannot change.');
    expect(reason(save([kept[0]!], earned))).toBe('accepted');
  });

  test.each([
    [[{ name: 'x'.repeat(41), stat: 'INT' as const }], 'Use at most 40 characters for a badge.'],
    [[{ name: 'Badge', stat: 'LUCK' as never }], 'Choose a stat for each badge.'],
    [[{ name: 'Badge', stat: 'INT' as const }, { name: ' badge ', stat: 'STR' as const }], 'Each badge needs its own name.'],
    [Array.from({ length: 13 }, (_, i) => ({ name: `B${i}`, stat: 'INT' as const })), 'Use at most 12 badges.'],
    [kept, 'Nothing changed.'],
  ])('a list is refused when it breaks a rule (%#)', (drafts, why) => {
    expect(reason(save(drafts))).toBe(why);
  });

  test('badges need a game first', () => {
    expect(reason(saveBadges(derive([], C1.today), [{ name: 'Badge', stat: 'INT' }], C1))).toBe('Start a game first.');
  });
});

describe('chapters with steps', () => {
  const guide: Quest = { id: 'guide', title: 'Write a guide', stat: 'CHA', xp: 100, cadence: 'milestone', steps: ['Outline', 'Draft', 'Publish'] };
  const walk: Quest = { ...guide, id: 'walk', title: 'Walk a trail', steps: undefined };
  const set: GameEvent = { ...setUp, content: { ...SAMPLE, quests: [read, guide, walk] } } as GameEvent;
  const done = (i: number): GameEvent => ({ id: `s${i}`, occurredAt: `2027-03-02T08:00:0${i}.000Z`, localDate: '2027-03-02', type: 'step_done', quest: guide, step: i });
  const s = derive([set], C.today);
  const one = derive([set, done(0)], C.today);

  test('a step is logged once, for today or yesterday', () => {
    expect(finishStep(s, 'guide', 0, '2027-03-09', C)).toMatchObject({ ok: true, event: { type: 'step_done', quest: guide, step: 0, localDate: '2027-03-09' } });
    expect(reason(finishStep(s, 'guide', 0, '2027-03-08', C))).toBe('You can log for today or yesterday.');
    expect(reason(finishStep(one, 'guide', 0, C.today, C))).toBe('This step is already done.');
    expect(reason(finishStep(s, 'guide', 3, C.today, C))).not.toBe('accepted');
  });

  test('a chapter with steps is not finished in one go', () => {
    expect(reason(finishQuest(s, guide, C.today, C))).toBe('Finish the steps of this chapter.');
    expect(reason(finishQuest(s, walk, C.today, C))).toBe('accepted');
  });

  test('the steps of a chapter are checked, and a finished one stays', () => {
    const save = (steps: string[], from = s, quest: Quest = guide) => saveQuest(from, { ...quest, steps }, C);
    expect(save([' Outline ', 'Draft'])).toMatchObject({ ok: true, event: { quest: { steps: ['Outline', 'Draft'] } } });
    expect(reason(save(['Same', 'same']))).not.toBe('accepted');
    expect(reason(save(['x'.repeat(61)]))).not.toBe('accepted');
    expect(reason(save(Array.from({ length: 9 }, (_, i) => `Step ${i}`)))).not.toBe('accepted');
    expect(reason(save(['Plan', 'Draft'], one))).toBe('A finished step cannot change.');
    expect(reason(save(['Outline'], one))).toBe('Leave at least one step to finish.');
    expect(reason(save(['Outline', 'Write'], one))).toBe('accepted');
  });

  test('an open chapter can come first', () => {
    expect(chapterFirst(s, 'walk', C)).toMatchObject({ ok: true, event: { type: 'quest_first', questId: 'walk' } });
    expect(reason(chapterFirst(s, 'gone', C))).not.toBe('accepted');
    expect(reason(chapterFirst(s, 'read', C))).not.toBe('accepted');
  });
});

describe('a new player answers five questions', () => {
  const draft: GoalDraft = { name: ' MIRA ', goal: 'Run ten kilometres', stat: 'STR', chapters: ['Run one', 'Run five', ''], steps: ['Find shoes', ''], habits: ['read'] };
  const none = derive([], C.today);

  test('the answers become the path of the game', () => {
    const r = startGoal(draft, SAMPLE, C);
    expect(r).toMatchObject({ ok: true, event: { type: 'content_set', content: {
      playerName: 'MIRA', rewards: SAMPLE.rewards, badges: SAMPLE.badges,
      quests: [read, { title: 'Run one', stat: 'STR', xp: 100, cadence: 'milestone', steps: ['Find shoes'] }, { title: 'Run five', stat: 'STR' }],
      boss: { title: 'Run ten kilometres', stat: 'STR', xp: 500 },
    } } });
    expect(none.content).toBeNull();
  });

  test('a page says what is missing', () => {
    expect(goalProblem({ ...draft, name: ' ' }, 'name')).not.toBeNull();
    expect(goalProblem({ ...draft, goal: ' ' }, 'goal')).toBe('Write one goal. You can change it later.');
    expect(goalProblem({ ...draft, goal: 'x'.repeat(41) }, 'goal')).toBe('Use at most 40 characters for the goal.');
    expect(goalProblem({ ...draft, chapters: ['', ' '] }, 'chapters')).toBe('Write at least one chapter.');
    expect(goalProblem({ ...draft, chapters: ['Run', 'run'] }, 'chapters')).toBe('Give each chapter its own name.');
    expect(goalProblem({ ...draft, steps: [] }, 'steps')).toBeNull();
    expect(reason(startGoal({ ...draft, chapters: [] }, SAMPLE, C))).toBe('Write at least one chapter.');
  });
});
