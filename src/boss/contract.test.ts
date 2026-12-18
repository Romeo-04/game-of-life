import { readdirSync, statSync } from 'node:fs';
import { gsap } from 'gsap';
import { describe, expect, test } from 'vitest';
import { type BossData, type BossScene, loadBoss } from './contract';

const DATA: BossData = { title: 'Ship the Big Project', parts: ['Plan', 'Build', 'Test', 'Polish', 'Ship'], part: 3, done: [0, 1, 2, 3], xp: 600 };
const MAX_IMAGE = 300 * 1024;

// jsdom has no canvas. The scenes must work without one.
HTMLCanvasElement.prototype.getContext = () => null;
// jsdom has no ResizeObserver either.
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const boss = (await loadBoss())!;
const moving = () => gsap.globalTimeline.getChildren(true, true, true).filter((a) => a.isActive());

test('all boss images are 300 KB or less', () => {
  const files = readdirSync('public/boss');
  expect(files.length).toBeGreaterThanOrEqual(6);
  for (const file of files) expect(statSync(`public/boss/${file}`).size, file).toBeLessThanOrEqual(MAX_IMAGE);
});

describe.each(Object.entries(boss.scenes) as [string, BossScene][])('%s', (_, scene) => {
  test('stops when it is skipped and leaves nothing behind', async () => {
    const stage = document.createElement('div');
    const skip = new AbortController();
    const end = scene(stage, DATA, { signal: skip.signal, reduced: false });
    expect(stage.childElementCount).toBeGreaterThan(0);
    skip.abort();
    await end;
    expect(stage.childElementCount).toBe(0);
    expect(moving()).toHaveLength(0);
  });

  test('is a still image with reduced motion', async () => {
    const stage = document.createElement('div');
    const skip = new AbortController();
    const end = scene(stage, DATA, { signal: skip.signal, reduced: true });
    expect(stage.childElementCount).toBeGreaterThan(0);
    expect(moving()).toHaveLength(0);
    skip.abort();
    await end;
    expect(stage.childElementCount).toBe(0);
  });
});

test('the hall is empty when its signal ends, and still with reduced motion', () => {
  const layer = document.createElement('div');
  const stop = new AbortController();
  boss.arena(layer, { done: [0, 1], total: 5, still: true }, stop.signal);
  expect(layer.childElementCount).toBeGreaterThan(0);
  expect(moving()).toHaveLength(0);
  stop.abort();
  expect(layer.childElementCount).toBe(0);
});
