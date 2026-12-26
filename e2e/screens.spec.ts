import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { SAMPLE } from '../src/data/sample';
import type { Content, GameEvent } from '../src/game/types';
import { coins, go, openGame, PLAYED, questButton, settled, stat, TODAY } from './game';

const upload = (page: Page, label: string, text: string) =>
  page.getByLabel(label).setInputFiles({ name: 'file.json', mimeType: 'application/json', buffer: Buffer.from(text) });

test('a reward costs coins, and a purchase can be undone', async ({ page }) => {
  await openGame(page);
  await go(page, 'Shop');
  await page.getByRole('button', { name: 'Buy Game night for 200 coins' }).click();
  await expect(coins(page, 140)).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(coins(page, 340)).toBeVisible();
});

test('the shop says how many coins are missing', async ({ page }) => {
  await openGame(page);
  await go(page, 'Shop');
  await expect(page.getByText('60 more coins')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Buy Nice meal out for 400 coins' })).toBeDisabled();
});

test('a badge gives 50 XP once', async ({ page }) => {
  await openGame(page);
  await go(page, 'Story');
  await page.getByRole('button', { name: 'Claim Day One' }).click();
  await expect(page.getByText('Day One is yours')).toBeVisible();
  await go(page, 'Today');
  await expect(stat(page, 'WIS')).toHaveAccessibleName('WIS, Spirit, level 2, 170 XP');
});

test('a locked arc shows the level that opens it', async ({ page }) => {
  await openGame(page);
  await go(page, 'Story');
  const arc = page.getByRole('listitem').filter({ hasText: 'Violet Hour' });
  await expect(arc).toContainText('Opens at total level 13');
  await expect(page.getByRole('button', { name: 'Replay Blue Edge' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Replay Violet Hour' })).toHaveCount(0);
});

test('the awakening can be replayed and skipped', async ({ page }) => {
  await openGame(page);
  await go(page, 'Story');
  await page.getByRole('button', { name: 'Replay Blue Edge' }).click();
  const scene = page.getByRole('dialog', { name: 'Arc 2: Blue Edge' });
  await expect(scene).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(scene).toBeHidden();
});

test('the weekly recap can be copied', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openGame(page);
  await go(page, 'Story');
  await page.getByRole('button', { name: 'Copy recap' }).click();
  await expect(page.getByRole('status')).toContainText('Recap copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Total level: 8');
});

test('a planned rest day gives 10 WIS XP', async ({ page }) => {
  await openGame(page);
  await go(page, 'Settings');
  await page.getByLabel('Rest day').fill(TODAY);
  await page.getByRole('button', { name: 'Plan rest day' }).click();
  await go(page, 'Today');
  await expect(stat(page, 'WIS')).toHaveAccessibleName('WIS, Spirit, level 2, 130 XP');
});

test('an exported game can be imported on another device', async ({ page, browser }) => {
  await openGame(page);
  await questButton(page, 'Train or walk 8,000 steps').click();
  await go(page, 'Settings');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export a backup' }).click();
  const file = await readFile(await (await download).path(), 'utf8');
  await expect(page.getByText('Last export: 2027-03-10')).toBeVisible();

  const other = await browser.newPage();
  await openGame(other, PLAYED.slice(0, 1));
  await go(other, 'Settings');
  await upload(other, 'Import a backup', file);
  await expect(other.getByRole('status')).toContainText('imported');
  await go(other, 'Today');
  await expect(stat(other, 'STR')).toHaveAccessibleName('STR, Body, level 2, 200 XP');
  await expect(coins(other, 360)).toBeVisible();
  await other.close();
});

test('a broken file shows a message and changes nothing', async ({ page }) => {
  await openGame(page);
  await go(page, 'Settings');
  await upload(page, 'Import a backup', '{"format":"life-rpg-backup","version":1,"events":[{"id":"x"}]}');
  await expect(page.getByRole('status')).toContainText('Nothing was changed');
  await upload(page, 'Import game content', 'not json');
  await expect(page.getByRole('status')).toContainText('not valid game content');
  await expect(coins(page, 340)).toBeVisible();
});

const MINE: Content = {
  ...SAMPLE,
  playerName: 'MIRA VALE',
  quests: [{ id: 'paint', title: 'Paint for ten minutes', stat: 'WIS', xp: 10, cadence: 'daily' }],
  rewards: [{ id: 'tea', name: 'Good tea', price: 80 }],
};

test('a new player can start with their own file', async ({ page }) => {
  await page.goto('./');
  await upload(page, 'Import game content', JSON.stringify(MINE));
  await expect(questButton(page, 'Paint for ten minutes')).toBeVisible();
  await expect(page.getByText('MIRA VALE')).toBeVisible();
});

test('own content replaces the sample game and starts from zero', async ({ page }) => {
  await openGame(page);
  await go(page, 'Settings');
  await upload(page, 'Import game content', JSON.stringify(MINE));
  await expect(coins(page, 0)).toBeVisible();
  await go(page, 'Today');
  await expect(questButton(page, 'Paint for ten minutes')).toBeVisible();
  await expect(page.getByLabel('Total level 4', { exact: true })).toBeVisible();
});

/** A history as a backup file. */
const backupOf = (events: GameEvent[]) => JSON.stringify({ format: 'life-rpg-backup', version: 1, events });
const ownGame = (events: GameEvent[]) => events.map((e) => (e.type === 'content_set' ? { ...e, content: MINE } : { ...e, id: `own-${e.id}` }));

test('a backup of the sample game cannot enter or erase an own game', async ({ page }) => {
  await openGame(page, ownGame(PLAYED));
  await go(page, 'Settings');
  await upload(page, 'Import a backup', backupOf(PLAYED.map((e) => ({ ...e, id: `demo-${e.id}` }))));
  await expect(page.getByRole('status')).toContainText('sample game');
  await expect(coins(page, 340)).toBeVisible();
  await upload(page, 'Import game content', JSON.stringify(MINE));
  await expect(page.getByRole('status')).toContainText('Game content imported');
  await expect(coins(page, 340)).toBeVisible();
});

test('own progress stays when the sample content is in the history too', async ({ page }) => {
  await openGame(page, [...ownGame(PLAYED), { id: 'mixed', localDate: '2027-03-09', occurredAt: '2027-03-09T03:00:00.000Z', type: 'content_set', content: { ...SAMPLE, rewards: MINE.rewards } }]);
  await go(page, 'Settings');
  await upload(page, 'Import game content', JSON.stringify(MINE));
  await expect(page.getByRole('status')).toContainText('Game content imported');
  await expect(coins(page, 340)).toBeVisible();
});

test('a double tap buys one reward', async ({ page }) => {
  await openGame(page);
  await go(page, 'Shop');
  await page.getByRole('button', { name: 'Buy Coffee treat' }).dblclick();
  await expect(coins(page, 290)).toBeVisible();
});

test('own rewards change only on the first day of a month', async ({ page }) => {
  const mine: GameEvent[] = [{ id: 'mine', localDate: '2027-03-02', occurredAt: '2027-03-02T01:00:00.000Z', type: 'content_set', content: MINE }];
  await openGame(page, mine);
  await go(page, 'Settings');
  await upload(page, 'Import game content', JSON.stringify({ ...MINE, rewards: [{ id: 'tea', name: 'Good tea', price: 10 }] }));
  await expect(page.getByRole('status')).toContainText('first day of a month');
});

test('a changed sample still takes the first own rewards on any day', async ({ page }) => {
  await openGame(page);
  await go(page, 'Quests');
  await page.getByRole('button', { name: 'Remove Read 20 pages' }).click();
  await go(page, 'Settings');
  await upload(page, 'Import game content', JSON.stringify(MINE));
  await expect(page.getByRole('status')).toContainText('Game content imported');
  await expect(coins(page, 340)).toBeVisible();
});

test('the motion setting stays after a reload', async ({ page }) => {
  await openGame(page);
  await go(page, 'Settings');
  await page.getByRole('checkbox', { name: 'Reduce motion' }).check();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Reduce motion' })).toBeChecked();
  await expect(page.locator('html')).toHaveAttribute('data-still', '');
});

test('no screen is wider than the display', async ({ page }) => {
  await openGame(page);
  for (const name of ['Quests', 'Shop', 'Story', 'Settings']) {
    await go(page, name);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await settled(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  }
});

test('keyboard focus never hides under the top bar or the bottom menu', async ({ page }) => {
  // A short screen, so that every screen scrolls.
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 640 });
  await openGame(page);
  /** The focused button or field, if a bar covers it. The links of the bars themselves are always clear. */
  const covered = () => page.evaluate(() => {
    const node = document.activeElement;
    if (!node || node === document.body || node.closest('.topbar')) return '';
    const box = node.getBoundingClientRect();
    const under = [...document.querySelectorAll('.topbar, .topbar nav')]
      .map((bar) => bar.getBoundingClientRect())
      .some((bar) => box.bottom > bar.top + 0.5 && box.top < bar.bottom - 0.5 && box.right > bar.left && box.left < bar.right);
    return under ? `${node.tagName.toLowerCase()} "${(node.getAttribute('aria-label') ?? node.textContent ?? '').trim().slice(0, 30)}" at ${Math.round(box.top)} to ${Math.round(box.bottom)}` : '';
  });
  // The game opens on Today, so Today comes last: a click on the open screen turns the page, but the menu does not
  // change, so `go` cannot tell when that turn begins.
  for (const name of ['Quests', 'Shop', 'Story', 'Settings', 'Today']) {
    await go(page, name);
    await settled(page);
    // One turn of each key visits every stop on the screen, and the empty stop after the last one.
    const stops = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]')]
      .filter((node) => node.tabIndex >= 0 && !node.matches(':disabled') && node.checkVisibility()).length);
    const hidden: string[] = [];
    for (const key of ['Tab', 'Shift+Tab']) {
      for (let step = 0; step <= stops; step++) {
        await page.keyboard.press(key);
        const where = await covered();
        if (where) hidden.push(`${key}: ${where}`);
      }
    }
    expect(hidden, name).toEqual([]);
  }
});

test('on a phone every button, link and field is at least 44 px wide and high', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'Touch sizes matter on the phone.');
  await openGame(page);
  for (const screen of ['today', 'quests', 'shop', 'story', 'settings']) {
    await page.evaluate((name) => { window.location.hash = `#${name}`; }, screen);
    await expect(page.getByRole('link', { name: new RegExp(`^${screen}$`, 'i') })).toHaveAttribute('aria-current', 'page');
    // The windows open with a short animation; measure them when they stand still.
    await settled(page);
    const small = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-page] :is(a, button, input, select, textarea)')]
      .filter((node) => node.checkVisibility() && !node.closest('.sr-only') && getComputedStyle(node).opacity !== '0')
      // A field inside a label is tapped through its label.
      .map((node) => ({ node, box: (node.closest('label') ?? node).getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && (box.width < 44 || box.height < 44))
      .map(({ node, box }) => `${node.tagName.toLowerCase()} "${(node.getAttribute('aria-label') ?? node.textContent ?? '').trim().slice(0, 30)}" ${Math.round(box.width)}x${Math.round(box.height)}`));
    expect(small, screen).toEqual([]);
  }
});
