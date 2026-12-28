import { expect, type Page, test } from '@playwright/test';
import { coins, go, openGame, questButton, settled, startFast, stat } from './game';

const width = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('a new player starts an own game with only a name', async ({ page }) => {
  await page.goto('./');
  await startFast(page, 'Mira Vale');
  await expect(page.getByText('Mira Vale', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Total level 4', { exact: true })).toBeVisible();
  await expect(coins(page, 0)).toBeVisible();
  await questButton(page, 'Read 20 pages').click();
  await expect(coins(page, 15)).toBeVisible();
  await page.reload();
  await expect(page.getByText('Mira Vale', { exact: true })).toBeVisible();
  await expect(coins(page, 15)).toBeVisible();
});

test('a start needs a name that is not the one of the sample player', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByRole('button', { name: 'Start fast with example quests' }).click();
  await expect(page.getByRole('alert')).toHaveText('Write a player name.');
  await page.getByLabel('Your player name').fill('KAI ARDEN');
  await page.getByRole('button', { name: 'Start fast with example quests' }).click();
  await expect(page.getByRole('alert')).toHaveText('This is the name of the sample player. Choose another one.');
  await expect(page.getByRole('navigation')).toHaveCount(0);
});

test('an own game started from the sample begins at zero', async ({ page }) => {
  await openGame(page);
  await go(page, 'Settings');
  await page.getByLabel('Your player name').fill('Mira Vale');
  await page.getByRole('button', { name: 'Start my game' }).click();
  await expect(page.getByRole('heading', { name: 'Quests', exact: true })).toBeVisible();
  await expect(page.getByText('Mira Vale', { exact: true })).toBeVisible();
  await expect(coins(page, 0)).toBeVisible();
  await expect(stat(page, 'INT')).toHaveAccessibleName('INT, Mind, level 1, 0 XP');
});

test('a new name in Settings keeps the progress, and undo brings the old name back', async ({ page }) => {
  await page.goto('./');
  await startFast(page, 'Mira Vale');
  await questButton(page, 'Train or walk 8,000 steps').click();
  await go(page, 'Settings');
  await expect(page.getByLabel('Your player name')).toHaveValue('Mira Vale');
  await page.getByLabel('Your player name').fill('Mira V');
  await page.getByRole('button', { name: 'Save name' }).click();
  await expect(coins(page, 20)).toBeVisible();
  await go(page, 'Today');
  await expect(page.getByText('Mira V', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Undo: Your name is now Mira V.' }).click();
  await expect(page.getByText('Mira Vale', { exact: true })).toBeVisible();
});

test('the longest name fits the display', async ({ page }) => {
  await page.goto('./');
  expect(await width(page)).toBe(0);
  await startFast(page, 'W'.repeat(24));
  const name = page.getByText('W'.repeat(24), { exact: true });
  await expect(name).toBeVisible();
  // A window that is still opening is smaller than it will be.
  await settled(page);
  expect(await width(page)).toBe(0);
  const box = (await name.boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test('a new player answers five questions and sees the first step on Today', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByLabel('Your player name').fill('Mira Vale');
  await page.keyboard.press('Enter');
  await page.getByLabel('Your goal').fill('Run my first 10 km');
  await page.getByRole('radio', { name: 'STR Body' }).check();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel('Chapter 1').fill('Run 1 km without a stop');
  await page.getByLabel('Chapter 2').fill('Run 5 km');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel('Step 1').fill('Find my running shoes');
  await page.getByLabel('Step 2').fill('Walk the route once');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('checkbox', { name: 'Read 20 pages' }).uncheck();
  await page.getByRole('button', { name: 'Start my game' }).click();
  const next = page.getByRole('region', { name: 'Next step' });
  await expect(next.getByRole('heading', { name: 'Find my running shoes' })).toBeVisible();
  await expect(next).toContainText('Chapter 1 of 2');
  await expect(page.getByRole('heading', { name: 'Run my first 10 km' })).toBeVisible();
  await expect(questButton(page, 'Train or walk 8,000 steps')).toBeVisible();
  await expect(questButton(page, 'Read 20 pages')).toHaveCount(0);
  await page.reload();
  await expect(next.getByRole('heading', { name: 'Find my running shoes' })).toBeVisible();
});

test('each question says what is missing, and Back keeps the answers', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'New game' }).click();
  const next = page.getByRole('button', { name: 'Next' });
  await next.click();
  await expect(page.getByRole('alert')).toHaveText('Write a player name.');
  await page.getByLabel('Your player name').fill('Mira Vale');
  await next.click();
  await expect(page.getByLabel('Your goal')).toBeFocused();
  await next.click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByLabel('Your player name')).toHaveValue('Mira Vale');
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('button', { name: 'Play with the sample' })).toBeVisible();
});
