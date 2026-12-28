import { expect, type Page } from '@playwright/test';
import { SAMPLE } from '../src/data/sample';
import type { GameEvent, Quest, Stat } from '../src/game/types';

/** A Wednesday. The browser runs in the Tokyo time zone, see playwright.config.ts. */
export const TODAY = '2027-03-10';

const at = (id: string, localDate: string) => ({ id, localDate, occurredAt: `${localDate}T01:00:00.000Z` });
const earned = (id: string, localDate: string, stat: Stat, xp: number): GameEvent => ({
  ...at(id, localDate),
  type: 'quest_done',
  quest: { id, title: id, stat, xp, cadence: 'milestone' } satisfies Quest,
});

/** INT 435, STR 180, CHA 60, WIS 120, total level 8, streak 5, coins 340, boss 3 of 5. */
export const PLAYED: GameEvent[] = [
  { ...at('content', '2027-03-01'), type: 'content_set', content: SAMPLE },
  earned('int-1', '2027-03-05', 'INT', 400),
  earned('int-2', '2027-03-06', 'INT', 35),
  earned('str', '2027-03-07', 'STR', 180),
  earned('cha', '2027-03-08', 'CHA', 60),
  earned('wis', '2027-03-09', 'WIS', 120),
  ...[0, 1, 2].map((part): GameEvent => ({ ...at(`boss-${part}`, '2027-03-09'), type: 'boss_part_done', boss: SAMPLE.boss!, part })),
  { ...at('spent', '2027-03-09'), type: 'reward_bought', reward: { id: 'old', name: 'Old treat', price: 455 } },
];

/** Opens the game with these events already saved on the device. With no time, the page keeps the real clock. */
export async function openGame(page: Page, events: GameEvent[] = PLAYED, time: string | null = `${TODAY}T10:00:00+09:00`): Promise<void> {
  if (time !== null) await page.clock.install({ time: new Date(time) });
  await page.goto('./');
  await expect(page.getByRole('button', { name: 'Play with the sample' })).toBeVisible();
  await page.evaluate(async (list) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('life-rpg-local');
      open.addEventListener('success', () => resolve(open.result));
      open.addEventListener('error', () => reject(open.error));
    });
    const tx = db.transaction('events', 'readwrite');
    for (const e of list) tx.objectStore('events').put(e);
    await new Promise((resolve) => { tx.addEventListener('complete', resolve); });
    db.close();
  }, events);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Quests', exact: true })).toBeVisible();
}

/**
 * Opens a screen from the menu. The page handles the new address after the click has returned, so this waits until
 * the menu marks the screen as open. By then the page turn has begun, and `settled` waits for its end.
 */
export async function go(page: Page, name: string): Promise<void> {
  const link = page.getByRole('navigation').getByRole('link', { name });
  await link.click();
  await expect(link).toHaveAttribute('aria-current', 'page');
}

/** From the first screen into an own game with the example quests. */
export async function startFast(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByLabel('Your player name').fill(name);
  await page.getByRole('button', { name: 'Start fast with example quests' }).click();
}

export const stat = (page: Page, name: Stat) => page.getByRole('group', { name: new RegExp(`^${name},`) });
export const questButton = (page: Page, title: string) => page.getByRole('button', { name: `Finish ${title}` });
/**
 * Waits until every animation with an end has ended. The endless ones of a scene can keep running. A script moves
 * the page turn, so the browser does not list it: it runs while its layer holds the copies of the old page.
 */
export const settled = (page: Page) => page.waitForFunction(() => !document.querySelector('.turn > *') && document.getAnimations()
  .every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity));
/** Found by its role, so that a copy of the page in a moving scene does not count. */
export const coins = (page: Page, count: number) => page.getByRole('img', { name: `${count} coins`, exact: true });
