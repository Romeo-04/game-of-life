import { expect, type Page, test } from '@playwright/test';
import type { GameEvent, Reward } from '../src/game/types';
import { coins, openGame, PLAYED, settled } from './game';

const form = (page: Page) => page.getByRole('dialog', { name: 'Rewards' });
const line = (page: Page, n: number) => form(page).getByLabel(`Reward ${n}`, { exact: true });
const price = (page: Page, n: number) => form(page).getByLabel(`Price ${n}`, { exact: true });
const go = (page: Page, name: string) => page.getByRole('navigation').getByRole('link', { name }).click();
const buy = (page: Page, name: string, cost: number) => page.getByRole('button', { name: `Buy ${name} for ${cost} coins` });
const OWN: Reward[] = [{ id: 'walk', name: 'Long walk', price: 30 }, { id: 'book', name: 'New book', price: 300 }];
const OWN_GAME: GameEvent[] = [...PLAYED, { id: 'own', localDate: '2027-03-09', occurredAt: '2027-03-09T03:00:00.000Z', type: 'rewards_set', rewards: OWN }];

test('the first own rewards come on any day, and then they wait for the next month', async ({ page }) => {
  await openGame(page);
  await go(page, 'Shop');
  await page.getByRole('button', { name: 'Set your rewards' }).click();
  for (const n of [4, 3, 2]) { await line(page, n).fill(''); await price(page, n).fill(''); }
  await line(page, 1).fill('Long walk');
  await price(page, 1).fill('30');
  await line(page, 2).fill('Concert ticket');
  await price(page, 2).fill('900');
  await form(page).getByRole('button', { name: 'Save rewards' }).click();
  await expect(form(page)).toBeHidden();
  await expect(page.locator('.rewards > li')).toHaveCount(2);
  await expect(page.getByText('Next change: 1 April.')).toBeVisible();
  await expect(page.getByRole('button', { name: /rewards$/ })).toHaveCount(0);
  await page.reload();
  // A faster second tap counts as a double tap.
  await page.waitForTimeout(700);
  await buy(page, 'Long walk', 30).click();
  await expect(coins(page, 310)).toBeVisible();
  await expect(buy(page, 'Concert ticket', 900)).toBeDisabled();
});

test('on the first day of a month the player changes a price and removes a reward, and undo takes it back', async ({ page }) => {
  await openGame(page, OWN_GAME, '2027-04-01T10:00:00+09:00');
  await go(page, 'Shop');
  await expect(page.getByText('Today is the first day of the month.')).toBeVisible();
  await page.getByRole('button', { name: 'Change rewards' }).click();
  await price(page, 1).fill('40');
  await line(page, 2).fill('');
  await price(page, 2).fill('');
  await form(page).getByRole('button', { name: 'Save rewards' }).click();
  await expect(buy(page, 'Long walk', 40)).toBeVisible();
  await expect(page.getByText('New book')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(buy(page, 'Long walk', 30)).toBeVisible();
  await expect(buy(page, 'New book', 300)).toBeVisible();
});

test('on another day own rewards cannot change', async ({ page }) => {
  await openGame(page, OWN_GAME);
  await go(page, 'Shop');
  await expect(page.getByText('Next change: 1 April.')).toBeVisible();
  await expect(page.getByRole('button', { name: /rewards$/ })).toHaveCount(0);
});

test('the form says why a list is refused', async ({ page }) => {
  await openGame(page, OWN_GAME, '2027-04-01T10:00:00+09:00');
  await go(page, 'Shop');
  await page.getByRole('button', { name: 'Change rewards' }).click();
  await line(page, 3).fill(' long  WALK ');
  await price(page, 3).fill('50');
  await form(page).getByRole('button', { name: 'Save rewards' }).click();
  await expect(form(page).getByRole('alert')).toHaveText('Each reward needs its own name.');
  await line(page, 3).fill('Movie');
  await price(page, 3).fill('ten');
  await form(page).getByRole('button', { name: 'Save rewards' }).click();
  await expect(form(page).getByRole('alert')).toHaveText('Give each reward a whole price from 1 to 99,999 coins.');
});

test('a double tap saves the rewards once', async ({ page }) => {
  await openGame(page, OWN_GAME, '2027-04-01T10:00:00+09:00');
  await go(page, 'Shop');
  await page.getByRole('button', { name: 'Change rewards' }).click();
  await price(page, 2).fill('250');
  await form(page).getByRole('button', { name: 'Save rewards' }).dblclick();
  await expect(buy(page, 'New book', 250)).toBeVisible();
  await expect(form(page)).toBeHidden();
  // One undo gives the old price back, so the double tap made one change.
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(buy(page, 'New book', 300)).toBeVisible();
});

test('ten long rewards fit the form and the shop', async ({ page }) => {
  const long = Array.from({ length: 10 }, (_, i): Reward => ({ id: `r${i}`, name: `${i}${'W'.repeat(39)}`, price: 99_999 }));
  await openGame(page, [...PLAYED, { ...OWN_GAME.at(-1)!, type: 'rewards_set', rewards: long } as GameEvent], '2027-04-01T10:00:00+09:00');
  await go(page, 'Shop');
  const extra = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await settled(page);
  expect(await extra()).toBe(0);
  await page.getByRole('button', { name: 'Change rewards' }).click();
  await expect(line(page, 10)).toHaveValue(long[9]!.name);
  await expect(line(page, 11)).toHaveCount(0);
  expect(await form(page).evaluate((d) => d.scrollWidth - d.clientWidth)).toBe(0);
  await form(page).getByRole('button', { name: 'Save rewards' }).scrollIntoViewIfNeeded();
  await expect(form(page).getByRole('button', { name: 'Save rewards' })).toBeInViewport();
});
