import type { Content, GameEvent } from '../game/types';

/** Made-up content for the demo and the tests. Real content is imported and never enters this repository. */
export const SAMPLE: Content = {
  playerName: 'KAI ARDEN',
  quests: [
    { id: 'read', title: 'Read 20 pages', stat: 'INT', xp: 15, cadence: 'daily' },
    { id: 'move', title: 'Train or walk 8,000 steps', stat: 'STR', xp: 20, cadence: 'daily' },
    { id: 'journal', title: 'Write 3 journal lines', stat: 'WIS', xp: 10, cadence: 'daily' },
    { id: 'reach-out', title: 'Message one friend', stat: 'CHA', xp: 10, cadence: 'daily' },
    { id: 'study', title: 'Finish one course chapter', stat: 'INT', xp: 20, cadence: 'daily' },
    { id: 'demo', title: 'Build a small working demo', stat: 'INT', xp: 150, cadence: 'weekly' },
    { id: 'first-guide', title: 'Write your first guide', stat: 'CHA', xp: 200, cadence: 'milestone', steps: ['Choose one topic', 'List five questions', 'Answer them in plain words', 'Share the guide'] },
  ],
  boss: { id: 'big-project', title: 'Ship the Big Project', stat: 'INT', xp: 600, parts: ['Plan', 'Build', 'Test', 'Polish', 'Ship'] },
  rewards: [
    { id: 'coffee', name: 'Coffee treat', price: 50 },
    { id: 'episode', name: 'Guilt-free episode', price: 100 },
    { id: 'games', name: 'Game night', price: 200 },
    { id: 'meal', name: 'Nice meal out', price: 400 },
  ],
  badges: [
    { id: 'day-one', name: 'Day One', stat: 'WIS' },
    { id: 'iron-week', name: 'Iron Week', stat: 'STR' },
    { id: 'bookworm', name: 'Bookworm', stat: 'INT' },
  ],
};

const keyOf = (c: Content) => [c.playerName, ...c.quests.map((q) => q.id)].join();

/** True only when this history never held the player's own content, also not content that was undone. */
export function isSampleGame(events: GameEvent[]): boolean {
  if (events.some((e) => ['quest_set', 'quest_removed', 'boss_set', 'badges_set', 'rewards_set', 'player_named'].includes(e.type))) return false;
  const contents = events.flatMap((e) => (e.type === 'content_set' ? [e.content] : []));
  return contents.length > 0 && contents.every((c) => keyOf(c) === keyOf(SAMPLE));
}

/**
 * The first rewards of the player's own can come in on any day, also after a start with the sample. Rewards
 * that were undone do not count, so an undo does not lock the rewards until the next month.
 */
export function hasOwnRewards(events: GameEvent[]): boolean {
  const sample = JSON.stringify(SAMPLE.rewards);
  const undone = new Set(events.flatMap((e) => (e.type === 'voided' ? [e.targetId] : [])));
  return events.some((e) => !undone.has(e.id) && (e.type === 'rewards_set' || (e.type === 'content_set' && JSON.stringify(e.content.rewards) !== sample)));
}
