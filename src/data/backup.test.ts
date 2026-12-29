import { expect, test } from 'vitest';
import type { GameEvent } from '../game/types';
import { BackupError, exportBackup, readBackup, readContent } from './backup';
import { SAMPLE } from './sample';

const at = (id: string) => ({ id, occurredAt: '2027-03-01T08:00:00.000Z', localDate: '2027-03-01' });
const events: GameEvent[] = [
  { ...at('1'), type: 'content_set', content: SAMPLE },
  { ...at('2'), type: 'quest_done', quest: SAMPLE.quests[0]! },
  { ...at('3'), type: 'boss_part_done', boss: SAMPLE.boss!, part: 2 },
  { ...at('4'), type: 'reward_bought', reward: SAMPLE.rewards[0]! },
  { ...at('5'), type: 'rest_day' },
  { ...at('6'), type: 'badge_earned', badge: SAMPLE.badges[0]! },
  { ...at('7'), type: 'day_planned', questIds: ['read'] },
  { ...at('8'), type: 'voided', targetId: '2' },
  { ...at('9'), type: 'quest_set', quest: SAMPLE.quests[1]! },
  { ...at('10'), type: 'quest_removed', questId: 'read' },
  { ...at('11'), type: 'player_named', name: 'MIRA VALE' },
  { ...at('12'), type: 'boss_set', boss: SAMPLE.boss! },
  { ...at('13'), type: 'rewards_set', rewards: SAMPLE.rewards },
  { ...at('14'), type: 'badges_set', badges: SAMPLE.badges },
  { ...at('15'), type: 'step_done', quest: { ...SAMPLE.quests.at(-1)!, steps: ['Plan', 'Write'] }, step: 1 },
  { ...at('16'), type: 'quest_first', questId: 'read' },
];

test('a backup gives back the same events', () => {
  expect(readBackup(exportBackup(events))).toEqual(events);
});

const broken = (change: object) => JSON.stringify({ format: 'life-rpg-backup', version: 1, events: [{ ...events[1], ...change }] });
test.each([
  ['cut off', exportBackup(events).slice(0, -40)],
  ['another kind of file', '{"hello":1}'],
  ['an unknown event', broken({ type: 'cheat' })],
  ['a quest change with no quest', broken({ type: 'quest_set', quest: undefined })],
  ['a boss change with no parts', broken({ type: 'boss_set', boss: { ...SAMPLE.boss, parts: [] } })],
  ['a reward change with two rewards of the same id', broken({ type: 'rewards_set', rewards: [SAMPLE.rewards[0], SAMPLE.rewards[0]] })],
  ['a reward change with a price that is text', broken({ type: 'rewards_set', rewards: [{ ...SAMPLE.rewards[0], price: '50' }] })],
  ['a badge change with an unknown stat', broken({ type: 'badges_set', badges: [{ ...SAMPLE.badges[0], stat: 'LUCK' }] })],
  ['a step with no number', broken({ type: 'step_done' })],
  ['a chapter with an empty list of steps', broken({ quest: { ...SAMPLE.quests[0], steps: [] } })],
  ['a new name with no text', broken({ type: 'player_named', name: '' })],
  ['a wrong date', broken({ localDate: 'yesterday' })],
  ['XP that is text', broken({ quest: { ...SAMPLE.quests[0], xp: '15' } })],
  ['negative XP', broken({ quest: { ...SAMPLE.quests[0], xp: -15 } })],
])('a backup with %s is refused', (_, json) => {
  expect(() => readBackup(json)).toThrow(BackupError);
  expect(() => readBackup(json)).toThrow('This file is not a complete Life RPG backup. Nothing was changed.');
});

test('a content file is read, and a wrong one is refused', () => {
  expect(readContent(JSON.stringify(SAMPLE))).toEqual(SAMPLE);
  const twice = { ...SAMPLE, quests: [SAMPLE.quests[0], SAMPLE.quests[0]] };
  for (const wrong of [{ ...SAMPLE, rewards: undefined }, { ...SAMPLE, boss: { ...SAMPLE.boss, parts: [] } }, twice]) {
    expect(() => readContent(JSON.stringify(wrong))).toThrow('This file is not valid game content. Nothing was changed.');
  }
});
