import { expect, test } from 'vitest';
import type { SceneData } from '../contract';
import { awaken } from './awaken';

// jsdom has no canvas. The scene must work without one.
HTMLCanvasElement.prototype.getContext = () => null;

const DATA: SceneData = { stat: 'INT', xp: 15, coins: 15, fromLevel: 9, toLevel: 10, totalLevel: 30, title: 'Read 20 pages' };
const LENGTH = 8;

test('the stats of the end card are all on screen 0.85 s before the awakening ends', async () => {
  const stage = document.createElement('div');
  const skip = new AbortController();
  const end = awaken(stage, DATA, { signal: skip.signal, reduced: false, freezeAt: (LENGTH - 0.85) / LENGTH });
  const facts = [...stage.querySelectorAll<HTMLElement>('.colour-fact')];
  expect(facts).toHaveLength(3);
  for (const fact of facts) expect(fact.style.opacity).toBe('1');
  skip.abort();
  await end;
});
