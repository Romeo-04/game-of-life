import type { SceneData } from '../arcs/contract';
import { SAMPLE } from '../data/sample';
import { derive } from '../game/derive';
import { ARC_FROM_LEVEL, type ArcId, levelFor } from '../game/levels';
import { type GameEvent, type GameState, type Stat, STATS } from '../game/types';

/** A fixed day, so the bench shows the same page each time. */
export const BENCH_DAY = '2027-03-10';

/** The least XP of this stat level. */
function xpOf(level: number): number {
  let xp = 0;
  while (levelFor(xp) < level) xp += 5;
  return xp;
}

/**
 * The sample player at the first total level of this arc. `stat` gets the last level, so a scene can show
 * it as the level that was just reached.
 */
export function benchGame(arc: ArcId, stat: Stat): { events: GameEvent[]; state: GameState; scene: SceneData } {
  const total = ARC_FROM_LEVEL.find((a) => a.id === arc)!.from;
  const others = STATS.filter((s) => s !== stat);
  const levels = { [stat]: Math.ceil(total / 4) } as Record<Stat, number>;
  let left = total - levels[stat];
  others.forEach((s, i) => {
    levels[s] = Math.floor(left / (others.length - i));
    left -= levels[s];
  });
  const at = { occurredAt: `${BENCH_DAY}T01:00:00.000Z`, localDate: BENCH_DAY };
  const events: GameEvent[] = [
    { ...at, id: 'content', type: 'content_set', content: SAMPLE },
    ...STATS.map((s): GameEvent => ({ ...at, id: `xp-${s}`, type: 'quest_done', quest: { id: `xp-${s}`, title: s, stat: s, xp: xpOf(levels[s]), cadence: 'milestone' } })),
  ];
  const state = derive(events, BENCH_DAY);
  const scene: SceneData = { stat, xp: 20, coins: 20, fromLevel: levels[stat] - 1, toLevel: levels[stat], totalLevel: state.totalLevel, title: 'Read 20 pages' };
  return { events, state, scene };
}
