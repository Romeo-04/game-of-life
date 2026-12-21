import type { ArcId } from './levels';

export const STATS = ['INT', 'STR', 'CHA', 'WIS'] as const;
export type Stat = (typeof STATS)[number];
export type Cadence = 'daily' | 'weekly' | 'milestone';

export interface Quest { id: string; title: string; stat: Stat; xp: number; cadence: Cadence }
export interface Boss { id: string; title: string; stat: Stat; xp: number; parts: string[] }
export interface Reward { id: string; name: string; price: number }
export interface Badge { id: string; name: string; stat: Stat }
export interface Content { playerName: string; quests: Quest[]; boss: Boss | null; rewards: Reward[]; badges: Badge[] }

/** `id` is a UUID, `occurredAt` a UTC ISO time, `localDate` the player's own date as YYYY-MM-DD. */
interface EventBase { id: string; occurredAt: string; localDate: string }

/** Events carry a copy of the quest, boss, reward or badge, so a later edit cannot change history. */
export type GameEvent = EventBase &
  (
    | { type: 'quest_done'; quest: Quest }
    | { type: 'boss_part_done'; boss: Boss; part: number }
    | { type: 'reward_bought'; reward: Reward }
    | { type: 'rest_day' }
    | { type: 'badge_earned'; badge: Badge }
    | { type: 'day_planned'; questIds: string[] }
    | { type: 'content_set'; content: Content }
    /** Adds the quest, or replaces the one with the same id. */
    | { type: 'quest_set'; quest: Quest }
    | { type: 'quest_removed'; questId: string }
    /** A new boss, or an edit of the boss with the same id. */
    | { type: 'boss_set'; boss: Boss }
    /** Replaces all badges. */
    | { type: 'badges_set'; badges: Badge[] }
    /** Replaces all rewards. */
    | { type: 'rewards_set'; rewards: Reward[] }
    | { type: 'player_named'; name: string }
    | { type: 'voided'; targetId: string }
  );

export type BonusPct = 0 | 10 | 20 | 30;

export interface GameState {
  content: Content | null;
  xp: Record<Stat, number>;
  levels: Record<Stat, number>;
  totalLevel: number;
  arc: ArcId;
  coins: number;
  /** `bonusPct` is what a quest done today gets. */
  streak: { days: number; bonusPct: BonusPct };
  /** Quest ids that cannot be done again today. */
  done: string[];
  /** Up to 3 daily quest ids for today. */
  plan: string[];
  /** All parts when the boss is beaten. */
  bossPartsDone: number[];
  badges: string[];
  /** By event id. An event with no entry gave no XP. */
  awards: Record<string, { xp: number; stat: Stat }>;
}
