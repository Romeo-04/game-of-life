import { expect, test } from 'vitest';
import { arcFor, levelFor, levelProgress } from './levels';

test.each([
  [0, 1], [99, 1], [100, 2], [249, 2], [250, 3], [449, 3], [450, 4], [699, 4], [700, 5], [999, 5], [1000, 6], [1300, 7],
])('xp %i is level %i', (xp, level) => expect(levelFor(xp)).toBe(level));

test('progress gives the XP range of the current level', () =>
  expect(levelProgress(435)).toEqual({ level: 3, from: 250, to: 450 }));

test.each([
  [4, 'draft'], [7, 'draft'], [8, 'edge'], [12, 'edge'], [13, 'violet'], [19, 'violet'], [20, 'red'], [29, 'red'], [30, 'colour'],
])('total level %i is arc %s', (total, arc) => expect(arcFor(total)).toBe(arc));
