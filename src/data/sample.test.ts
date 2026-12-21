import { expect, test } from 'vitest';
import type { Content, GameEvent } from '../game/types';
import { hasOwnRewards, isSampleGame, SAMPLE } from './sample';

const OWN: Content = { ...SAMPLE, playerName: 'MIRA VALE' };
const set = (id: string, content: Content): GameEvent => ({ id, occurredAt: '2027-03-01T08:00:00.000Z', localDate: '2027-03-01', type: 'content_set', content });
const undone = (targetId: string): GameEvent => ({ id: `undo-${targetId}`, occurredAt: '2027-03-01T09:00:00.000Z', localDate: '2027-03-01', type: 'voided', targetId });

test('only a history that never held own content is a sample game', () => {
  expect(isSampleGame([set('a', SAMPLE)])).toBe(true);
  expect(isSampleGame([])).toBe(false);
  expect(isSampleGame([set('a', OWN)])).toBe(false);
  expect(isSampleGame([set('a', OWN), set('b', SAMPLE)])).toBe(false);
  expect(isSampleGame([set('a', SAMPLE), undone('a'), set('b', OWN)])).toBe(false);
});

test('a sample game with a change is the player\'s own game', () => {
  const at = { occurredAt: '2027-03-02T08:00:00.000Z', localDate: '2027-03-02' };
  expect(isSampleGame([set('a', SAMPLE), { ...at, id: 'b', type: 'quest_set', quest: { ...SAMPLE.quests[0]!, id: 'mine' } }])).toBe(false);
  expect(isSampleGame([set('a', SAMPLE), { ...at, id: 'b', type: 'quest_removed', questId: 'read' }])).toBe(false);
  expect(isSampleGame([set('a', SAMPLE), { ...at, id: 'b', type: 'player_named', name: 'MIRA VALE' }])).toBe(false);
  expect(isSampleGame([set('a', SAMPLE), { ...at, id: 'b', type: 'boss_set', boss: { ...SAMPLE.boss!, title: 'Mine' } }])).toBe(false);
  expect(isSampleGame([set('a', SAMPLE), { ...at, id: 'b', type: 'rewards_set', rewards: [] }])).toBe(false);
  expect(isSampleGame([set('a', SAMPLE), { ...at, id: 'b', type: 'badges_set', badges: [] }])).toBe(false);
});

test('the sample rewards are not own rewards', () => {
  expect(hasOwnRewards([set('a', SAMPLE)])).toBe(false);
  expect(hasOwnRewards([set('a', SAMPLE), set('b', { ...SAMPLE, rewards: [] })])).toBe(true);
});

test('rewards that the player set in the game are own rewards, until they are undone', () => {
  const change: GameEvent = { id: 'b', occurredAt: '2027-03-02T08:00:00.000Z', localDate: '2027-03-02', type: 'rewards_set', rewards: [] };
  expect(hasOwnRewards([set('a', SAMPLE), change])).toBe(true);
  expect(hasOwnRewards([set('a', SAMPLE), change, undone('b')])).toBe(false);
  expect(hasOwnRewards([set('a', SAMPLE), set('b', { ...SAMPLE, rewards: [] }), undone('b')])).toBe(false);
});
