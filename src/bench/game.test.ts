import { describe, expect, it } from 'vitest';
import { ARC_FROM_LEVEL } from '../game/levels';
import { STATS } from '../game/types';
import { benchGame } from './game';

describe('benchGame', () => {
  for (const { id, from } of ARC_FROM_LEVEL) {
    for (const stat of STATS) {
      it(`starts ${id} at total level ${from} with ${stat} just levelled`, () => {
        const { state, scene } = benchGame(id, stat);
        expect(state.arc).toBe(id);
        expect(state.totalLevel).toBe(from);
        expect(scene).toMatchObject({ stat, totalLevel: from, toLevel: state.levels[stat], fromLevel: state.levels[stat] - 1 });
      });
    }
  }
});
