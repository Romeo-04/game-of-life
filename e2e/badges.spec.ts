import { expect, type Page, test } from '@playwright/test';
import type { Badge, GameEvent } from '../src/game/types';
import { SAMPLE } from '../src/data/sample';
import { openGame, PLAYED } from './game';

const form = (page: Page) => page.getByRole('dialog', { name: 'Badges' });
const line = (page: Page, n: number) => form(page).getByLabel(`Badge ${n}`, { exact: true });
const statOf = (page: Page, n: number) => form(page).getByLabel(`Stat ${n}`, { exact: true });
const save = (page: Page) => form(page).getByRole('button', { name: 'Save badges' });
const claim = (page: Page, name: string) => page.getByRole('button', { name: `Claim ${name}` });
const openStory = (page: Page) => page.getByRole('navigation').getByRole('link', { name: 'Story' }).click();
const EARNED: GameEvent[] = [...PLAYED, { id: 'got', localDate: '2027-03-09', occurredAt: '2027-03-09T04:00:00.000Z', type: 'badge_earned', badge: SAMPLE.badges[0]! }];

test('the player adds a badge, renames one, removes one, and claims the new one after a reload', async ({ page }) => {
  await openGame(page);
  await openStory(page);
  await page.getByRole('button', { name: 'Change badges' }).click();
  await line(page, 2).fill('Iron Month');
  await line(page, 4).fill('Early bird');
  await statOf(page, 4).selectOption('STR');
  await line(page, 3).fill('');
  await save(page).click();
  await expect(form(page)).toBeHidden();
  await page.reload();
  await page.waitForTimeout(700);
  await expect(page.locator('.badges > li')).toHaveCount(3);
  await expect(claim(page, 'Iron Month')).toBeVisible();
  await expect(claim(page, 'Bookworm')).toHaveCount(0);
  await claim(page, 'Early bird').click();
  await expect(page.getByText('Early bird is yours')).toBeVisible();
});

test('an earned badge stays as it is, and undo gives the old list back', async ({ page }) => {
  await openGame(page, EARNED);
  await openStory(page);
  await page.getByRole('button', { name: 'Change badges' }).click();
  await expect(form(page).getByText('Day One')).toBeVisible();
  await expect(form(page).getByText('An earned badge stays as it is.')).toBeVisible();
  await expect(line(page, 1)).toHaveValue('Iron Week');
  await line(page, 1).fill('');
  await line(page, 2).fill('');
  await save(page).click();
  await expect(page.locator('.badges > li')).toHaveCount(1);
  await expect(page.getByText('Day One is yours')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('.badges > li')).toHaveCount(3);
});

test('the form says why a list is refused, and an unchanged list closes without a change', async ({ page }) => {
  await openGame(page);
  await openStory(page);
  await page.getByRole('button', { name: 'Change badges' }).click();
  await line(page, 4).fill(' bookWORM ');
  await save(page).click();
  await expect(form(page).getByRole('alert')).toHaveText('Each badge needs its own name.');
  await line(page, 4).fill('');
  await save(page).click();
  await expect(form(page)).toBeHidden();
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);
});

test('without badges the story says so, and the first badge can be added', async ({ page }) => {
  await openGame(page, [...PLAYED, { id: 'none', localDate: '2027-03-09', occurredAt: '2027-03-09T04:00:00.000Z', type: 'badges_set', badges: [] }]);
  await openStory(page);
  await expect(page.getByText('No badges yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Add badges' }).click();
  await line(page, 1).fill('First step');
  await save(page).click();
  await expect(claim(page, 'First step')).toBeVisible();
});

test('a double tap saves the badges once', async ({ page }) => {
  await openGame(page);
  await openStory(page);
  await page.getByRole('button', { name: 'Change badges' }).click();
  await line(page, 1).fill('Day Zero');
  await save(page).dblclick();
  await expect(claim(page, 'Day Zero')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(claim(page, 'Day One')).toBeVisible();
});

test('twelve long badges fit the form and the story', async ({ page }) => {
  const long = Array.from({ length: 12 }, (_, i): Badge => ({ id: `b${i}`, name: `${i}${'W'.repeat(i < 10 ? 39 : 38)}`, stat: 'WIS' }));
  await openGame(page, [...EARNED, { id: 'many', localDate: '2027-03-09', occurredAt: '2027-03-09T05:00:00.000Z', type: 'badges_set', badges: long }]);
  await openStory(page);
  const extra = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await extra()).toBe(0);
  await page.getByRole('button', { name: 'Change badges' }).click();
  await expect(line(page, 12)).toHaveValue(long[11]!.name);
  await expect(line(page, 13)).toHaveCount(0);
  expect(await form(page).evaluate((d) => d.scrollWidth - d.clientWidth)).toBe(0);
  await save(page).scrollIntoViewIfNeeded();
  await expect(save(page)).toBeInViewport();
});
