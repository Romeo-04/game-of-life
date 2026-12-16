import { expect, test } from 'vitest';
import { weeklyRecap } from './recap';
import type { GameEvent, Stat } from './types';

const at = (id: string, localDate: string) => ({ id, localDate, occurredAt: `${localDate}T09:00:00.000Z` });
const earned = (id: string, localDate: string, stat: Stat, xp: number): GameEvent => ({
  ...at(id, localDate), type: 'quest_done', quest: { id, title: id, stat, xp, cadence: 'milestone' },
});
const boss = { id: 'b', title: 'The Big Project', stat: 'INT' as const, xp: 600, parts: ['Plan', 'Build', 'Ship'] };
const content: GameEvent = { ...at('c', '2027-03-01'), type: 'content_set', content: { playerName: 'KAI ARDEN', quests: [], boss, rewards: [], badges: [] } };

const events: GameEvent[] = [
  content,
  { ...at('old-badge', '2027-03-07'), type: 'badge_earned', badge: { id: 'old', name: 'Old badge', stat: 'WIS' } },
  earned('read', '2027-03-08', 'INT', 450),
  { ...at('part', '2027-03-09'), type: 'boss_part_done', boss, part: 0 },
  { ...at('badge', '2027-03-14'), type: 'badge_earned', badge: { id: 'day-one', name: 'Day One', stat: 'WIS' } },
  earned('next-week', '2027-03-15', 'STR', 300),
];

test('the recap shows the game at the end of that week', () => {
  expect(weeklyRecap(events, '2027-03-08').split('\n')).toEqual([
    'Week: 2027-03-08 to 2027-03-14',
    'Total level: 8',
    'INT: Lv 4 (450 XP), STR: Lv 1 (0 XP), CHA: Lv 1 (0 XP), WIS: Lv 2 (100 XP)',
    'Coins: 550',
    'Streak: 2 days',
    'Badges this week: Day One',
    'Boss: The Big Project, 1 / 3 parts',
  ]);
});

test('an undone badge and an empty week are not in the recap', () => {
  const undone: GameEvent = { ...at('undo', '2027-03-14'), type: 'voided', targetId: 'badge' };
  const recap = weeklyRecap([...events, undone], '2027-03-08');
  expect(recap).toContain('Badges this week: none');
  expect(weeklyRecap([], '2027-03-08')).toContain('Boss: none');
});
