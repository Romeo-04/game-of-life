import type { Cadence, Stat } from '../game/types';

export const STAT_NAMES: Record<Stat, string> = { INT: 'Mind', STR: 'Body', CHA: 'Social', WIS: 'Spirit' };
export const CADENCE_NAMES: Record<Cadence, string> = { daily: 'Daily', weekly: 'Weekly', milestone: 'One time' };
