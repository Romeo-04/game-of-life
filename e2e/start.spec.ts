import { expect, type Page, test } from '@playwright/test';
import { openGame, questButton, stat } from './game';

const go = (page: Page, name: string) => page.getByRole('navigation').getByRole('link', { name }).click();
const width = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('a new player starts an own game with only a name', async ({ page }) => {
  await page.goto('./');
  await page.getByLabel('Your player name').fill('Mira Vale');
  await page.getByRole('button', { name: 'Start my game' }).click();
  await expect(page.getByText('Mira Vale', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Total level 4', { exact: true })).toBeVisible();
  await expect(page.getByLabel('0 coins', { exact: true })).toBeVisible();
  await questButton(page, 'Read 20 pages').click();
  await expect(page.getByLabel('15 coins', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Mira Vale', { exact: true })).toBeVisible();
  await expect(page.getByLabel('15 coins', { exact: true })).toBeVisible();
});

test('a start needs a name that is not the one of the sample player', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Start my game' }).click();
  await expect(page.getByRole('alert')).toHaveText('Write a player name.');
  await page.getByLabel('Your player name').fill('KAI ARDEN');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).toHaveText('This is the name of the sample player. Choose another one.');
  await expect(page.getByRole('navigation')).toHaveCount(0);
});

test('an own game started from the sample begins at zero', async ({ page }) => {
  await openGame(page);
  await go(page, 'Settings');
  await page.getByLabel('Your player name').fill('Mira Vale');
  await page.getByRole('button', { name: 'Start my game' }).click();
  await expect(page.getByRole('heading', { name: 'Ink your next move' })).toBeVisible();
  await expect(page.getByText('Mira Vale', { exact: true })).toBeVisible();
  await expect(page.getByLabel('0 coins', { exact: true })).toBeVisible();
  await expect(stat(page, 'INT')).toHaveAccessibleName('INT, Mind, level 1, 0 XP');
});

test('a new name in Settings keeps the progress, and undo brings the old name back', async ({ page }) => {
  await page.goto('./');
  await page.getByLabel('Your player name').fill('Mira Vale');
  await page.getByRole('button', { name: 'Start my game' }).click();
  await questButton(page, 'Train or walk 8,000 steps').click();
  await go(page, 'Settings');
  await expect(page.getByLabel('Your player name')).toHaveValue('Mira Vale');
  await page.getByLabel('Your player name').fill('Mira V');
  await page.getByRole('button', { name: 'Save name' }).click();
  await expect(page.getByLabel('20 coins', { exact: true })).toBeVisible();
  await go(page, 'Today');
  await expect(page.getByText('Mira V', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Undo: Your name is now Mira V.' }).click();
  await expect(page.getByText('Mira Vale', { exact: true })).toBeVisible();
});

test('the longest name fits the display', async ({ page }) => {
  await page.goto('./');
  expect(await width(page)).toBe(0);
  await page.getByLabel('Your player name').fill('W'.repeat(24));
  await page.getByRole('button', { name: 'Start my game' }).click();
  const name = page.getByText('W'.repeat(24), { exact: true });
  await expect(name).toBeVisible();
  expect(await width(page)).toBe(0);
  const box = (await name.boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
});
