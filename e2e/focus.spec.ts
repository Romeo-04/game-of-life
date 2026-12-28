import { expect, type Page, test } from '@playwright/test';
import { coins, openGame, questButton } from './game';

const focus = (page: Page) => page.getByRole('dialog', { name: 'Focus' });
const start = (page: Page, title: string) => page.getByRole('button', { name: `Start ${title}` });
/** The buttons of the window wait for the second tap of a double tap. */
const ready = (page: Page) => expect(page.locator('.focus:not([data-fresh])')).toBeVisible();

test('a focus goes on after a reload, and Finish logs the step', async ({ page }) => {
  await openGame(page);
  await start(page, 'Choose one topic').click();
  await expect(focus(page).getByRole('timer')).toHaveText(/^(25:00|24:5\d)$/);
  await page.clock.fastForward('10:00');
  await page.reload();
  await expect(focus(page).getByRole('timer')).toHaveText(/^14:5\d$|^15:00$/);
  await page.clock.fastForward(1000);
  await ready(page);
  await focus(page).getByRole('button', { name: 'Finish Choose one topic' }).click();
  await expect(focus(page)).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText('Choose one topic: done. Next: List five questions.');
  await page.reload();
  await expect(focus(page)).toHaveCount(0);
});

test('a daily quest can be done with the clock, and it pays the usual XP', async ({ page }) => {
  await openGame(page);
  await page.getByRole('button', { name: 'Focus on Write 3 journal lines' }).click();
  await ready(page);
  await focus(page).getByRole('button', { name: 'Finish Write 3 journal lines' }).click();
  await expect(coins(page, 350)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Write 3 journal lines is done' })).toBeVisible();
});

test('the end of the time asks what happened and logs nothing by itself', async ({ page }) => {
  await openGame(page);
  await start(page, 'Choose one topic').click();
  await focus(page).getByRole('radio', { name: '5 min', exact: true }).check();
  await page.clock.fastForward('05:01');
  await expect(focus(page).getByRole('status')).toHaveText('Time is up. Did you finish it?');
  await expect(page).toHaveTitle(/^Time is up/);
  await focus(page).getByRole('button', { name: '5 more minutes' }).click();
  await expect(focus(page).getByRole('timer')).toHaveText(/^(05:00|04:5\d)$/);
  await page.clock.fastForward('05:01');
  await focus(page).getByRole('button', { name: 'Not yet' }).click();
  await expect(focus(page)).toHaveCount(0);
  await expect(questButton(page, 'Choose one topic')).toBeVisible();
  await expect(coins(page, 340)).toBeVisible();
});

test('Escape stops the clock, and the next focus keeps the chosen length', async ({ page }) => {
  await openGame(page);
  await start(page, 'Choose one topic').click();
  await focus(page).getByRole('radio', { name: '45 min' }).check();
  await page.keyboard.press('Escape');
  await expect(focus(page)).toHaveCount(0);
  await page.waitForTimeout(700);
  await start(page, 'Choose one topic').click();
  await expect(focus(page).getByRole('radio', { name: '45 min' })).toBeChecked();
});

test('a double tap on Start or Finish does one thing', async ({ page }) => {
  await openGame(page);
  await start(page, 'Choose one topic').dblclick();
  await expect(focus(page)).toBeVisible();
  await expect(questButton(page, 'Choose one topic').first()).toBeAttached();
  await ready(page);
  const box = (await focus(page).getByRole('button', { name: 'Finish Choose one topic' }).boundingBox())!;
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  await expect(focus(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'List five questions' })).toBeVisible();
  await expect(coins(page, 340)).toBeVisible();
});

test('the focus window fits the display', async ({ page }) => {
  await openGame(page);
  await start(page, 'Choose one topic').click();
  await expect(focus(page)).toBeVisible();
  expect(await focus(page).evaluate((d) => d.scrollWidth - d.clientWidth)).toBe(0);
  const stop = (await focus(page).getByRole('button', { name: 'Stop' }).boundingBox())!;
  expect(stop.y + stop.height).toBeLessThanOrEqual(page.viewportSize()!.height);
});
