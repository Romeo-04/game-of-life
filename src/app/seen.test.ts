import { afterEach, expect, test, vi } from 'vitest';
import { hasSeen, markSeen } from './seen';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

test('a seen awakening is remembered for that player and arc only', () => {
  markSeen('Mira Vale/edge');
  expect(hasSeen('Mira Vale/edge')).toBe(true);
  expect(hasSeen('Mira Vale/violet')).toBe(false);
  expect(hasSeen('Juno Reyes/edge')).toBe(false);
});

test('a broken saved list counts as nothing seen', () => {
  localStorage.setItem('life-rpg-seen-arcs', '{not json');
  expect(hasSeen('Mira Vale/edge')).toBe(false);
  markSeen('Mira Vale/edge');
  expect(hasSeen('Mira Vale/edge')).toBe(true);
});

test('full storage does not stop the game', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError'); });
  expect(() => markSeen('Mira Vale/edge')).not.toThrow();
  expect(hasSeen('Mira Vale/edge')).toBe(false);
});
