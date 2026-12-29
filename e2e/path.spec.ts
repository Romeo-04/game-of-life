import { expect, type Page, test } from '@playwright/test';
import { SAMPLE } from '../src/data/sample';
import type { Quest } from '../src/game/types';
import { coins, go, openGame, PLAYED, questButton } from './game';

/** Small XP, so no level-up scene covers the page. */
const chapter = (title: string, steps?: string[]): Quest => ({ id: title, title, stat: 'CHA', xp: 5, cadence: 'milestone', steps });
const CHAPTERS = [chapter('Plant a tree', ['Buy a spade', 'Dig a hole']), chapter('Plant a forest')];
const PATH = PLAYED.map((e) => (e.type === 'content_set' ? { ...e, content: { ...e.content, quests: [...CHAPTERS, ...SAMPLE.quests.filter((q) => q.cadence !== 'milestone')] } } : e));
const next = (page: Page) => page.getByRole('region', { name: 'Next step' });
const task = (page: Page, title: string) => next(page).getByRole('heading', { name: title });

test('the path leads from step to step, and the last step pays the chapter once', async ({ page }) => {
  await openGame(page, PATH);
  await expect(next(page)).toContainText('Chapter 1 of 2');
  await questButton(page, 'Buy a spade').click();
  await expect(page.getByRole('status')).toContainText('Buy a spade: done. Next: Dig a hole.');
  await expect(coins(page, 340)).toBeVisible();
  await expect(next(page).getByRole('img', { name: '1 of 2 steps done' })).toBeVisible();
  // A faster second tap counts as a double tap.
  await page.waitForTimeout(700);
  await questButton(page, 'Dig a hole').click();
  await expect(coins(page, 345)).toBeVisible();
  await expect(task(page, 'Plant a forest')).toBeVisible();
  await expect(next(page)).toContainText('Chapter 2 of 2');
  await page.reload();
  await expect(task(page, 'Plant a forest')).toBeVisible();
  await expect(coins(page, 345)).toBeVisible();
});

test('a double tap finishes one step, and undo opens it again', async ({ page }) => {
  await openGame(page, PATH);
  await questButton(page, 'Buy a spade').dblclick();
  await expect(task(page, 'Dig a hole')).toBeVisible();
  await expect(coins(page, 340)).toBeVisible();
  await page.getByRole('button', { name: /^Undo: Buy a spade/ }).click();
  await expect(task(page, 'Buy a spade')).toBeVisible();
});

test('after the last chapter comes the boss, and after the boss the next goal', async ({ page }) => {
  await openGame(page, PATH.map((e) => (e.type === 'content_set' ? { ...e, content: { ...e.content, quests: [CHAPTERS[1]!] } } : e)));
  await questButton(page, 'Plant a forest').click();
  await expect(task(page, 'Polish')).toBeVisible();
  for (const part of ['Polish', 'Ship']) {
    await page.waitForTimeout(700);
    await next(page).getByRole('button', { name: `Finish the part ${part}` }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(async () => {
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 500 });
    }).toPass();
  }
  await expect(task(page, 'Polish')).toHaveCount(0);
  await expect(next(page)).toContainText('You reached the end of this path.');
  await next(page).getByRole('link', { name: 'Choose the next goal' }).click();
  await expect(page).toHaveURL(/#quests$/);
});

test('the player can do a later chapter first, and undo that', async ({ page }) => {
  await openGame(page, PATH);
  await page.getByText('Later on your path (1)').click();
  await page.getByRole('button', { name: 'Do Plant a forest now' }).click();
  await expect(task(page, 'Plant a forest')).toBeVisible();
  await page.getByRole('button', { name: /^Undo: Plant a forest/ }).click();
  await expect(task(page, 'Buy a spade')).toBeVisible();
});

test('a chapter without steps can be cut into steps from Today', async ({ page }) => {
  await openGame(page, PATH.map((e) => (e.type === 'content_set' ? { ...e, content: { ...e.content, quests: [CHAPTERS[1]!] } } : e)));
  await next(page).getByRole('button', { name: 'Cut it into small steps' }).click();
  const form = page.getByRole('dialog', { name: 'Edit quest' });
  await form.getByLabel('Step 1').fill('Ask for seeds');
  await form.getByLabel('Step 2').fill('Find a field');
  await form.getByRole('button', { name: 'Save changes' }).click();
  await expect(task(page, 'Ask for seeds')).toBeVisible();
  await go(page, 'Quests');
  await expect(page.getByRole('region', { name: 'Story path' })).toContainText('0 of 2 steps');
});

test('the mission of tomorrow takes the quests that waited', async ({ page }) => {
  await openGame(page);
  const mission = page.getByRole('list', { name: 'Daily mission' });
  for (const title of ['Read 20 pages', 'Train or walk 8,000 steps', 'Write 3 journal lines']) await questButton(page, title).click();
  await expect(page.getByText('Mission complete. The next one comes tomorrow.')).toBeVisible();
  await page.clock.setSystemTime(new Date('2027-03-11T08:00:00+09:00'));
  await page.reload();
  await expect(mission.getByRole('listitem')).toHaveCount(3);
  await expect(mission).toContainText('Message one friend');
  await expect(mission).toContainText('Finish one course chapter');
  const picked = await mission.innerText();
  await questButton(page, 'Message one friend').click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Message one friend is done' })).toBeVisible();
  expect((await mission.getByRole('heading').allInnerTexts()).every((title) => picked.includes(title))).toBe(true);
});
