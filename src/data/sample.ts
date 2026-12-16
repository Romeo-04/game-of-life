import type { Content } from '../game/types';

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
    { id: 'first-guide', title: 'Write your first guide', stat: 'CHA', xp: 200, cadence: 'milestone' },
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

/** A player who leaves the sample starts their own game from zero. */
export function isSample(content: Content | null): boolean {
  const key = (c: Content) => [c.playerName, ...c.quests.map((q) => q.id)].join();
  return content !== null && key(content) === key(SAMPLE);
}
