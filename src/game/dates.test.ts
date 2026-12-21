import { expect, test } from 'vitest';
import { dayAndMonth, nextMonthStart } from './dates';

test('the next first day of a month also crosses the year', () => {
  expect(nextMonthStart('2027-03-10')).toBe('2027-04-01');
  expect(nextMonthStart('2027-03-01')).toBe('2027-04-01');
  expect(nextMonthStart('2027-12-31')).toBe('2028-01-01');
});

test('a date reads as day and month', () => {
  expect(dayAndMonth('2027-04-01')).toBe('1 April');
  expect(dayAndMonth('2028-01-01')).toBe('1 January');
});
