import { expect, type Page, test } from '@playwright/test';
import { ARC_FROM_LEVEL, levelFor } from '../src/game/levels';
import { type GameEvent, type Stat, STATS } from '../src/game/types';
import { questButton, stat, TODAY } from './game';

/** `RECORD=1 npm run e2e -- run` keeps a video and a frame from the middle of each awakening in `test-results/`. */
const RECORD = Boolean(process.env.RECORD);
test.use({ video: RECORD ? 'on' : 'off' });

/**
 * One stop for each awakening. A script of made-up events brings the player to `levels`, with `stat` just
 * below its level. Then the player finishes `quest` in the app, and that quest opens the arc.
 */
const STOPS = [
  { arc: 'edge', quest: 'Write 3 journal lines', stat: 'WIS', xp: 10, levels: { INT: 3, STR: 2, CHA: 1, WIS: 2 } },
  { arc: 'violet', quest: 'Build a small working demo', stat: 'INT', xp: 150, levels: { INT: 5, STR: 3, CHA: 3, WIS: 2 } },
  { arc: 'red', quest: 'Read 20 pages', stat: 'INT', xp: 15, levels: { INT: 8, STR: 5, CHA: 4, WIS: 3 } },
  { arc: 'colour', quest: 'Train or walk 8,000 steps', stat: 'STR', xp: 20, levels: { INT: 10, STR: 9, CHA: 6, WIS: 5 } },
] as const satisfies { arc: string; quest: string; stat: Stat; xp: number; levels: Record<Stat, number> }[];

const ARCS = new Map(ARC_FROM_LEVEL.map((arc) => [arc.id as string, arc]));
const TAGLINES: Record<string, string> = {
  draft: 'Make a mark. Try again.',
  edge: 'The work becomes the weapon.',
  violet: 'The dark works for me.',
  red: 'No frame can hold me.',
  colour: 'I drew this life.',
};

const startOf = (level: number) => {
  let xp = 0;
  while (levelFor(xp) < level) xp += 50;
  return xp;
};
const look = (page: Page) => page.evaluate(() => document.documentElement.dataset.arc);
const xpOf = async (page: Page, name: Stat) => {
  const label = await stat(page, name).getAttribute('aria-label');
  return Number(/(\d+) XP$/.exec(label ?? '')![1]);
};

/** Saves the events on the device and opens the game again, as a sync from another device would. */
async function addEvents(page: Page, list: GameEvent[]) {
  await page.evaluate(async (events) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('life-rpg-local');
      open.addEventListener('success', () => resolve(open.result));
      open.addEventListener('error', () => reject(open.error));
    });
    const tx = db.transaction('events', 'readwrite');
    for (const e of events) tx.objectStore('events').put(e);
    await new Promise((resolve) => { tx.addEventListener('complete', resolve); });
    db.close();
  }, list);
  await page.reload();
}

test('a player goes from total level 4 to 30 and sees each awakening once, to its end', async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  const arcsAsked = new Set<string>();
  page.on('request', (request) => {
    const arc = /\/arcs\/(\w+)\//.exec(request.url())?.[1];
    if (arc) arcsAsked.add(arc);
  });

  await page.clock.install({ time: new Date(`${TODAY}T10:00:00+09:00`) });
  await page.goto('./');
  await page.getByLabel('Your player name').fill('Juno Reyes');
  await page.getByRole('button', { name: 'Start my game' }).click();
  await expect(page.getByLabel('Total level 4', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: TAGLINES.draft })).toBeVisible();
  expect(await look(page)).toBe('draft');
  expect([...arcsAsked]).toEqual(['draft']);

  for (const [n, stop] of STOPS.entries()) {
    const arc = ARCS.get(stop.arc)!;
    const before = await look(page);
    const script: GameEvent[] = [];
    for (const name of STATS) {
      const goal = startOf(stop.levels[name]) - (name === stop.stat ? stop.xp : 0);
      const xp = goal - (await xpOf(page, name));
      expect(xp, `${name} only goes up`).toBeGreaterThanOrEqual(0);
      if (xp === 0) continue;
      const id = `run-${stop.arc}-${name}`;
      script.push({ id, localDate: TODAY, occurredAt: `${TODAY}T00:30:00.000Z`, type: 'quest_done', quest: { id, title: id, stat: name, xp, cadence: 'milestone' } });
    }
    await addEvents(page, script);
    await expect(page.getByLabel(`Total level ${arc.from - 1}`, { exact: true })).toBeVisible();
    expect(await look(page)).toBe(before);
    expect(arcsAsked.has(stop.arc), `${arc.name} art waits for its awakening`).toBe(false);

    await questButton(page, stop.quest).click();
    const label = `Level up. ${stop.stat} is now level ${stop.levels[stop.stat]}. Total level ${arc.from}. A new arc starts: ${arc.name}.`;
    const scene = page.getByRole('dialog', { name: label, exact: true });
    await expect(scene).toBeVisible();
    if (RECORD) {
      await page.waitForTimeout(3000);
      await page.screenshot({ path: info.outputPath(`${n + 1}-${stop.arc}.png`) });
    }
    // The player watches to the end. The awakening lasts 8 s, or 11 s in a browser slowed down 16 times.
    // `src/arcs/run.test.ts` checks the exact time. This limit only finds a scene that never ends.
    await expect(scene).toBeHidden({ timeout: 20_000 });
    expect(await look(page)).toBe(stop.arc);
    await expect(page.getByRole('heading', { name: TAGLINES[stop.arc] })).toBeVisible();
    await expect(page.getByLabel(`Total level ${arc.from}`, { exact: true })).toBeVisible();
    expect(await page.locator('.stage-panel > *').count()).toBe(0);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }

  await page.reload();
  await expect(page.getByRole('heading', { name: TAGLINES.colour })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(errors).toEqual([]);
});
