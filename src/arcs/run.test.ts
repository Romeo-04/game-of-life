import { gsap } from 'gsap';
import { afterEach, expect, test, vi } from 'vitest';
import { LATE_MS, run } from './run';

afterEach(() => {
  gsap.ticker.wake();
  vi.useRealTimers();
});

test('a scene ends on time also when the frames are too slow to play it', async () => {
  vi.useFakeTimers();
  // No frame comes at all: the slowest device there can be.
  gsap.ticker.sleep();
  const stage = document.createElement('div');
  let ended = false;
  const scene = run(stage, { signal: new AbortController().signal, reduced: false }, 0.5, (tl) => {
    stage.append(document.createElement('canvas'));
    tl.to({}, { duration: 2 });
  }).then(() => { ended = true; });
  await vi.advanceTimersByTimeAsync(2000 + LATE_MS - 10);
  expect(ended).toBe(false);
  await vi.advanceTimersByTimeAsync(20);
  await scene;
  expect(ended).toBe(true);
  expect(stage.childElementCount).toBe(0);
});
