import type { ArcId } from './levels';

export const STATS = ['INT', 'STR', 'CHA', 'WIS'] as const;
export type Stat = (typeof STATS)[number];
export type Cadence = 'daily' | 'weekly' | 'milestone';

/** A `milestone` is a chapter of the path. Only a chapter can have `steps`, in order. */
export interface Quest { id: string; title: string; stat: Stat; xp: number; cadence: Cadence; steps?: string[] }
export interface Boss { id: string; title: string; stat: Stat; xp: number; parts: string[] }
export interface Reward { id: string; name: string; price: number }
export interface Badge { id: string; name: string; stat: Stat }
export interface Content { playerName: string; quests: Quest[]; boss: Boss | null; rewards: Reward[]; badges: Badge[] }

/** `id` is a UUID, `occurredAt` a UTC ISO time, `localDate` the player's own date as YYYY-MM-DD. */
interface EventBase { id: string; occurredAt: string; localDate: string }

/** Events carry a copy of the quest, boss, reward or badge, so a later edit cannot change history. */
export type GameEvent = EventBase &
  (
    /** `late` marks a quest that the player logged one day after its own date. */
    | { type: 'quest_done'; quest: Quest; late?: true }
    /** `step` is the place in `quest.steps`. The last open step finishes the chapter. */
    | { type: 'step_done'; quest: Quest; step: number }
    | { type: 'boss_part_done'; boss: Boss; part: number }
    | { type: 'reward_bought'; reward: Reward }
    | { type: 'rest_day' }
    | { type: 'badge_earned'; badge: Badge }
    | { type: 'day_planned'; questIds: string[] }
    | { type: 'content_set'; content: Content }
    /** Adds the quest, or replaces the one with the same id. */
    | { type: 'quest_set'; quest: Quest }
    | { type: 'quest_removed'; questId: string }
    /** Moves the quest before all others, so a chapter comes next on the path. */
    | { type: 'quest_first'; questId: string }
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
  /** The finished steps of each chapter that has steps, by quest id. */
  stepsDone: Record<string, number[]>;
  /** Up to 3 daily quest ids for today: the choice of the player for today, or the ones that waited longest. */
  plan: string[];
  /** All parts when the boss is beaten. */
  bossPartsDone: number[];
  badges: string[];
  /** By event id. An event with no entry gave no XP. */
  awards: Record<string, { xp: number; stat: Stat }>;
}
