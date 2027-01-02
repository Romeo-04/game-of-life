import { expect, test } from 'vitest';
import { swipeSide } from './useSwipeAway';

test.each([
  ['a long slow swipe to the right', 130, 0, 1],
  ['a long slow swipe to the left', -130, 0, -1],
  ['a short fast flick to the right', 40, 900, 1],
  ['a short fast flick to the left', -40, -900, -1],
  ['a short slow swipe', 60, 50, 0],
  ['a long swipe that is thrown back', 130, -400, 0],
  ['a swipe that is thrown over to the other side', 30, -2000, 0],
  ['no swipe', 0, 0, 0],
])('%s', (_name, x, speed, side) => {
  expect(swipeSide(x, speed, 362)).toBe(side);
});

test('a narrow element leaves after a third of its width', () => {
  expect(swipeSide(70, 0, 200)).toBe(1);
  expect(swipeSide(60, 0, 200)).toBe(0);
});
