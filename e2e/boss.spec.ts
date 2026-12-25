import { expect, type Page, test } from '@playwright/test';
import { SAMPLE } from '../src/data/sample';
import type { GameEvent } from '../src/game/types';
import { coins, openGame, PLAYED, settled, stat, TODAY } from './game';

const form = (page: Page, name = 'New boss') => page.getByRole('dialog', { name });
const part = (page: Page, n: number, name = 'New boss') => form(page, name).getByLabel(`Part ${n}`, { exact: true });
const section = (page: Page) => page.getByRole('region', { name: 'Boss', exact: true });
const go = (page: Page, name: string) => page.getByRole('navigation').getByRole('link', { name }).click();
const hits = (...parts: number[]) => parts.map((n): GameEvent => ({
  id: `hit-${n}`, localDate: '2027-03-09', occurredAt: '2027-03-09T02:00:00.000Z', type: 'boss_part_done', boss: SAMPLE.boss!, part: n,
}));
const DEFEATED = [...PLAYED, ...hits(3, 4)];

test('after a win the player sets the next boss and breaks its first part', async ({ page }) => {
  await openGame(page, DEFEATED);
  await page.getByRole('link', { name: 'Choose the next boss' }).click();
  await expect(section(page)).toContainText('defeated');
  await page.getByRole('button', { name: 'Choose the next boss' }).click();
  await form(page).getByLabel('What is your big goal?').fill('Run a Marathon');
  await part(page, 1).fill('5 km');
  await part(page, 2).fill('10 km');
  await part(page, 3).fill('Race day');
  await form(page).getByRole('radio', { name: 'STR Body' }).check();
  await form(page).getByRole('radio', { name: '+800' }).check();
  await form(page).getByRole('button', { name: 'Set boss' }).click();
  await expect(form(page)).toBeHidden();
  await expect(section(page)).toContainText('0 of 3 parts');
  await go(page, 'Today');
  // A faster second tap counts as a double tap.
  await page.waitForTimeout(700);
  await page.getByRole('button', { name: 'Break part 1 of 3: 5 km' }).click();
  await expect(page.getByRole('dialog', { name: 'Part 1 of 3 is broken: 5 km.' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.getByText('1 / 3 parts')).toBeVisible();
  // The win of the first boss stays.
  await expect(coins(page, 940)).toBeVisible();
});

test('a short boss falls after its last part and pays its XP', async ({ page }) => {
  const boss = { id: 'race', title: 'Run a Marathon', stat: 'STR', xp: 800, parts: ['5 km', 'Race day'] } as const;
  await openGame(page, [
    ...DEFEATED,
    { id: 'next', localDate: TODAY, occurredAt: `${TODAY}T00:10:00.000Z`, type: 'boss_set', boss: { ...boss, parts: [...boss.parts] } },
    { id: 'hit', localDate: TODAY, occurredAt: `${TODAY}T00:20:00.000Z`, type: 'boss_part_done', boss: { ...boss, parts: [...boss.parts] }, part: 0 },
  ]);
  await page.getByRole('button', { name: 'Break part 2 of 2: Race day' }).click();
  const fall = page.getByRole('dialog', { name: 'Run a Marathon is defeated.' });
  await expect(fall).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: /^Level up\. STR/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('region', { name: 'Boss', exact: true }).getByText('Defeated', { exact: true })).toBeVisible();
  await expect(stat(page, 'STR')).toHaveAccessibleName(/980 XP$/);
});

test('an edit keeps the broken parts, and undo takes the edit back', async ({ page }) => {
  await openGame(page);
  await go(page, 'Quests');
  await page.getByRole('button', { name: 'Edit Ship the Big Project' }).click();
  const edit = form(page, 'Edit boss');
  await expect(edit.getByLabel('Part 3, broken')).toBeDisabled();
  await part(page, 5, 'Edit boss').fill('');
  await part(page, 4, 'Edit boss').fill('Launch');
  await edit.getByRole('button', { name: 'Save changes' }).click();
  await expect(section(page)).toContainText('3 of 4 parts');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(section(page)).toContainText('3 of 5 parts');
});

test('an edit cannot defeat the boss, and the form says why', async ({ page }) => {
  await openGame(page);
  await go(page, 'Quests');
  await page.getByRole('button', { name: 'Edit Ship the Big Project' }).click();
  for (const n of [5, 4]) await part(page, n, 'Edit boss').fill('');
  await form(page, 'Edit boss').getByRole('button', { name: 'Save changes' }).click();
  await expect(form(page, 'Edit boss').getByRole('alert')).toHaveText('Leave at least one part to break.');
});

test('a double tap sets one boss', async ({ page }) => {
  await openGame(page, DEFEATED);
  await go(page, 'Quests');
  await page.getByRole('button', { name: 'Choose the next boss' }).click();
  await form(page).getByLabel('What is your big goal?').fill('Run a Marathon');
  await part(page, 1).fill('5 km');
  await part(page, 2).fill('Race day');
  await form(page).getByRole('button', { name: 'Set boss' }).dblclick();
  await expect(section(page)).toContainText('Run a Marathon');
  await expect(form(page, 'Edit boss')).toBeHidden();
});

test('the longest boss fits the display', async ({ page }) => {
  const title = 'W'.repeat(40);
  const parts = ['A', 'B', 'C', 'D', 'E'].map((c) => c + 'W'.repeat(19));
  await openGame(page, [...PLAYED.slice(0, 1), { id: 'long', localDate: TODAY, occurredAt: `${TODAY}T00:10:00.000Z`, type: 'boss_set', boss: { id: 'long', title, stat: 'INT', xp: 1000, parts } }]);
  const extra = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await settled(page);
  expect(await extra()).toBe(0);
  // The whole name of the boss is inside its view.
  expect(await page.locator('.boss-view').evaluate((view) => view.querySelector('h2')!.getBoundingClientRect().top >= view.getBoundingClientRect().top)).toBe(true);
  await go(page, 'Quests');
  await expect(section(page)).toContainText(title);
  await settled(page);
  expect(await extra()).toBe(0);
  await page.getByRole('button', { name: `Edit ${title}` }).click();
  expect(await form(page, 'Edit boss').evaluate((d) => d.scrollWidth - d.clientWidth)).toBe(0);
});
