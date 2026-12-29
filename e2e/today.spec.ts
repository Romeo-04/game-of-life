import { expect, type Page, test } from '@playwright/test';
import { SAMPLE } from '../src/data/sample';
import type { Quest } from '../src/game/types';
import { coins, openGame, PLAYED, questButton, settled, stat } from './game';

test('one tap finishes a quest and shows the level-up, Escape closes it', async ({ page }) => {
  await openGame(page);
  await expect(page.getByLabel('Total level 8', { exact: true })).toBeVisible();
  await questButton(page, 'Read 20 pages').click();
  const scene = page.getByRole('dialog', { name: 'Level up. INT is now level 4. Total level 9.' });
  await expect(scene).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(scene).toBeHidden();
  await expect(stat(page, 'INT')).toHaveAccessibleName('INT, Mind, level 4, 450 XP');
  await expect(page.getByLabel('Total level 9', { exact: true })).toBeVisible();
  await expect(coins(page, 355)).toBeVisible();
});

test('the level-up ends by itself', async ({ page }) => {
  await openGame(page);
  await questButton(page, 'Read 20 pages').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  // The level-up lasts 3.5 s and ends at 4.5 s at the latest. Without a graphics card it took 4.9 s, and 9.7 s
  // in a browser slowed down 12 times. `src/arcs/run.test.ts` checks the exact time; this limit only finds a
  // scene that never ends.
  await expect(page.getByRole('dialog')).toBeHidden({ timeout: 15_000 });
});

test('a double tap counts once, and undo takes it back', async ({ page }) => {
  await openGame(page);
  await questButton(page, 'Read 20 pages').dblclick();
  await page.keyboard.press('Escape');
  await expect(stat(page, 'INT')).toHaveAccessibleName('INT, Mind, level 4, 450 XP');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(stat(page, 'INT')).toHaveAccessibleName('INT, Mind, level 3, 435 XP');
  await expect(questButton(page, 'Read 20 pages')).toBeEnabled();
});

test('a second quest can be finished while the coins of the first still fly', async ({ page }) => {
  await openGame(page);
  await questButton(page, 'Train or walk 8,000 steps').click();
  // While the coins fly, the next panel is already open. A tap then waits for nothing but the pointer.
  await expect(page.locator('.flight')).toHaveCount(1);
  await expect(questButton(page, 'Write 3 journal lines')).toBeEnabled({ timeout: 100 });
  await questButton(page, 'Write 3 journal lines').click();
  await expect(stat(page, 'STR')).toHaveAccessibleName('STR, Body, level 2, 200 XP');
  await expect(stat(page, 'WIS')).toHaveAccessibleName('WIS, Spirit, level 2, 130 XP');
});

test('the player can log a quest for yesterday', async ({ page }) => {
  await openGame(page);
  await page.getByRole('radio', { name: 'Yesterday' }).check();
  await questButton(page, 'Train or walk 8,000 steps').click();
  await expect(page.getByRole('button', { name: 'Train or walk 8,000 steps is done' })).toBeDisabled();
  await page.getByRole('radio', { name: 'Today' }).check();
  await expect(questButton(page, 'Train or walk 8,000 steps')).toBeEnabled();
  await expect(stat(page, 'STR')).toHaveAccessibleName('STR, Body, level 2, 200 XP');
});

test('weekly quests and boss parts can be finished', async ({ page }) => {
  await openGame(page);
  await page.getByRole('button', { name: 'Break part 4 of 5: Polish' }).click();
  await expect(page.getByRole('dialog', { name: 'Part 4 of 5 is broken: Polish.' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByText('4 / 5 parts')).toBeVisible();
  await questButton(page, 'Build a small working demo').click();
  await page.keyboard.press('Escape');
  await expect(stat(page, 'INT')).toHaveAccessibleName('INT, Mind, level 4, 585 XP');
});

test('the last part makes the boss fall, then the boss pays its XP', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await openGame(page, [...PLAYED, { id: 'boss-3', localDate: '2027-03-09', occurredAt: '2027-03-09T01:00:00.000Z', type: 'boss_part_done', boss: SAMPLE.boss!, part: 3 }]);
  await page.getByRole('button', { name: 'Break part 5 of 5: Ship' }).click();
  const fall = page.getByRole('dialog', { name: 'Ship the Big Project is defeated.' });
  await expect(fall).toBeVisible();
  await expect(fall).toBeHidden({ timeout: 15_000 });
  // 600 XP for the boss take INT from level 3 to level 6.
  await expect(page.getByRole('dialog', { name: 'Level up. INT is now level 6. Total level 11.' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('region', { name: 'Boss', exact: true }).getByText('Defeated', { exact: true })).toBeVisible();
  await expect(stat(page, 'INT')).toHaveAccessibleName('INT, Mind, level 6, 1035 XP');
  expect(errors).toEqual([]);
});

test('a double tap breaks one boss part', async ({ page }) => {
  await openGame(page);
  await page.getByRole('button', { name: 'Break part 4 of 5: Polish' }).dblclick();
  await expect(page.getByRole('button', { name: 'Break part 5 of 5: Ship' })).toBeVisible();
  await expect(coins(page, 340)).toBeVisible();
});

/** Two turning points in a row. Small XP, so no level-up scene covers the second tap. */
const points = ['Plant a tree', 'Plant a forest'].map((title): Quest => ({ id: title, title, stat: 'CHA', xp: 5, cadence: 'milestone' }));
const TWO_POINTS = PLAYED.map((e) => (e.type === 'content_set' ? { ...e, content: { ...e.content, quests: [...points, ...e.content.quests] } } : e));

test('a double tap on a turning point leaves the next one open', async ({ page }) => {
  await openGame(page, TWO_POINTS);
  await questButton(page, 'Plant a tree').dblclick();
  await expect(questButton(page, 'Plant a forest')).toBeEnabled();
  await expect(coins(page, 345)).toBeVisible();
});

test('a double tap that a busy page handles late still counts once', async ({ page }) => {
  // The real clock: the test clock gives a tap the time the page reads it, and here the two times differ.
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo' }).format(new Date());
  const content = { ...SAMPLE, quests: [...points, ...SAMPLE.quests] };
  await openGame(page, [{ id: 'content', localDate: today, occurredAt: new Date().toISOString(), type: 'content_set', content }], null);
  const tree = questButton(page, 'Plant a tree');
  // In the middle of the screen, away from the menu at the bottom of a phone.
  await tree.evaluate((button) => button.scrollIntoView({ block: 'center' }));
  await settled(page);
  const box = (await tree.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  expect(await page.evaluate((point) => document.elementFromPoint(point.x, point.y)?.closest('button')?.getAttribute('aria-label'), { x, y })).toBe('Finish Plant a tree');
  const input = await page.context().newCDPSession(page);
  /** One tap, stamped with the time it happened in seconds. */
  const tap = async (at: number, clickCount: number) => {
    for (const type of ['mousePressed', 'mouseReleased'] as const) {
      await input.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount, timestamp: at });
    }
  };
  // A slow phone: the second tap comes 0.1 s after the first, but the page is still busy and gets to it 0.8 s later.
  const first = Date.now() / 1000;
  await tap(first, 1);
  await page.waitForTimeout(800);
  await tap(first + 0.1, 2);
  await expect(tree).toHaveCount(0);
  await expect(questButton(page, 'Plant a forest')).toBeEnabled();
  await expect(coins(page, 5)).toBeVisible();
});

test('a boss part can be logged for yesterday', async ({ page }) => {
  await openGame(page, PLAYED.filter((e) => e.localDate !== '2027-03-09'));
  await expect(page.getByText('4 day streak')).toBeVisible();
  await page.getByRole('radio', { name: 'Yesterday' }).check();
  await page.getByRole('button', { name: 'Break part 1 of 5: Plan' }).click();
  await page.waitForTimeout(700);
  await page.keyboard.press('Escape');
  await page.getByRole('radio', { name: 'Today' }).check();
  await page.getByRole('button', { name: 'Break part 2 of 5: Build' }).click();
  await page.waitForTimeout(700);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByText('6 day streak')).toBeVisible();
});

test('each finished quest can be undone for 10 seconds', async ({ page }) => {
  await openGame(page);
  await questButton(page, 'Train or walk 8,000 steps').click();
  await questButton(page, 'Write 3 journal lines').click();
  await page.getByRole('button', { name: 'Undo: Train or walk 8,000 steps' }).click();
  await expect(stat(page, 'STR')).toHaveAccessibleName('STR, Body, level 2, 180 XP');
  await expect(stat(page, 'WIS')).toHaveAccessibleName('WIS, Spirit, level 2, 130 XP');
  await page.clock.fastForward('00:11');
  await expect(page.getByRole('button', { name: /^Undo/ })).toHaveCount(0);
});

test('a step that could not be saved is saved later', async ({ page }) => {
  await openGame(page);
  await page.evaluate(() => {
    const real = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (names, mode, options) {
      if (mode === 'readwrite') throw new DOMException('The disk is full.', 'QuotaExceededError');
      return real.call(this, names, mode, options);
    };
    Object.assign(window, { freeSpace: () => { IDBDatabase.prototype.transaction = real; } });
  });
  await questButton(page, 'Train or walk 8,000 steps').click();
  await expect(page.getByRole('status')).toContainText('not saved yet');
  // The next step needs its own warning, because its message replaces the first one.
  await page.clock.fastForward('00:11');
  await questButton(page, 'Write 3 journal lines').click();
  await expect(page.getByRole('status')).toContainText('not saved yet');
  await page.evaluate(() => (window as unknown as { freeSpace(): void }).freeSpace());
  await page.clock.fastForward('01:05');
  await expect(page.getByRole('status')).toContainText('Everything is saved');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Train or walk 8,000 steps is done' })).toBeVisible();
});

test('a tap on an old page shows the new day and asks again', async ({ page }) => {
  await openGame(page);
  // The clock jumps and no timer runs, as after a sleep.
  await page.clock.setSystemTime(new Date('2027-03-11T08:00:00+09:00'));
  await questButton(page, 'Train or walk 8,000 steps').click();
  await expect(page.getByRole('status')).toContainText('A new day started');
  await expect(stat(page, 'STR')).toHaveAccessibleName('STR, Body, level 2, 180 XP');
  await questButton(page, 'Train or walk 8,000 steps').click();
  await page.getByRole('radio', { name: 'Yesterday' }).check();
  await expect(questButton(page, 'Train or walk 8,000 steps')).toBeEnabled();
});

test('a new day starts in the Today view', async ({ page }) => {
  await openGame(page, undefined, '2027-03-10T23:59:00+09:00');
  await page.getByRole('radio', { name: 'Yesterday' }).check();
  await page.clock.fastForward('02:00');
  await expect(page.getByRole('radio', { name: 'Today' })).toBeChecked();
});

test('the panels open again after midnight', async ({ page }) => {
  await openGame(page, undefined, '2027-03-10T23:59:00+09:00');
  await questButton(page, 'Train or walk 8,000 steps').click();
  await expect(page.getByRole('button', { name: 'Train or walk 8,000 steps is done' })).toBeVisible();
  await page.clock.fastForward('02:00');
  await expect(page.getByRole('button', { name: 'Train or walk 8,000 steps is done' })).toHaveCount(0);
  // The new mission takes a quest that waited longer.
  await expect(questButton(page, 'Message one friend')).toBeEnabled();
  await expect(questButton(page, 'Read 20 pages')).toBeEnabled();
});

test('a new player can start with the sample', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Play with the sample' }).click();
  await expect(page.getByLabel('Total level 4', { exact: true })).toBeVisible();
});

/** The wallet of the page, not of a copy in a scene. */
const wallet = (page: Page) => page.locator('.topbar .coins:not(.fx-page *)');

test('coins fly to the wallet, and the wallet counts up to the new total', async ({ page }) => {
  await openGame(page);
  await expect(wallet(page)).toHaveText('340');
  await questButton(page, 'Train or walk 8,000 steps').click();
  await expect(page.locator('.flight i').first()).toBeAttached();
  await expect(coins(page, 360)).toBeVisible();
  await expect(wallet(page)).not.toHaveText('360', { timeout: 100 });
  await expect(wallet(page)).toHaveText('360');
  await expect(page.locator('.flight')).toHaveCount(0);
});

test('with reduced motion no coins fly and the wallet shows the new total at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openGame(page);
  await questButton(page, 'Train or walk 8,000 steps').click();
  await expect(wallet(page)).toHaveText('360', { timeout: 100 });
  expect(await page.locator('.flight').count()).toBe(0);
});

test('with reduced motion the level-up is a still image', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openGame(page);
  await questButton(page, 'Read 20 pages').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('a screen reader finds the four stats as groups in one region', async ({ page }) => {
  await openGame(page);
  const stats = page.getByRole('region', { name: 'Stats' });
  await expect(stats.getByRole('group')).toHaveCount(4);
  await expect(stats.getByRole('group', { name: /^INT, / })).toBeVisible();
});

test('a quest row says how many coins it pays, not only a number', async ({ page }) => {
  await openGame(page);
  await expect(page.locator('[data-page] .quest').filter({ hasText: 'Read 20 pages' })).toContainText('+15 coins');
});

test('nothing is wider than the screen', async ({ page }) => {
  await openGame(page);
  await settled(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test('a quest is saved when the app is killed right after the tap', async ({ page, context }) => {
  await openGame(page);
  const devtools = await context.newCDPSession(page);
  const killed = page.waitForEvent('crash');
  // On a slow computer the tap itself takes a while, and a page that is killed before it has nothing to save.
  const tapped = page.waitForEvent('console', (message) => message.text() === 'tapped');
  // The page freezes in the moment of the tap, so nothing that runs later can save the quest.
  questButton(page, 'Read 20 pages').evaluate((button: HTMLButtonElement) => { button.click(); console.log('tapped'); for (;;); }).catch(() => {});
  await tapped;
  await page.waitForTimeout(500);
  devtools.send('Page.crash').catch(() => {});
  await killed;
  await page.close();

  const next = await context.newPage();
  await next.goto('./');
  await expect(next.getByRole('button', { name: 'Read 20 pages is done' })).toBeVisible();
});
