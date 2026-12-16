import { expect, type Page, test } from '@playwright/test';
import { questButton } from './game';

test.use({ serviceWorkers: 'allow' });

/** The art that the device keeps, as file names. */
const keptArt = (page: Page) => page.evaluate(async () =>
  (await (await caches.open('arc-art')).keys()).map((r) => new URL(r.url).pathname.split('/arcs/')[1]).toSorted());

const ACTIVE_ARC = ['hero', 'lead', 'panel-cha', 'panel-int', 'panel-str', 'panel-wis', 'splash'].map((name) => `draft/${name}.webp`);

async function loadOnce(page: Page): Promise<void> {
  await page.goto('./');
  await page.getByRole('button', { name: 'Play with the sample' }).click();
  await expect(questButton(page, 'Read 20 pages')).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => keptArt(page)).toEqual(ACTIVE_ARC);
}

test('after one load the game works offline and keeps the progress', async ({ page, context }) => {
  await loadOnce(page);
  await context.setOffline(true);
  await page.reload();
  await questButton(page, 'Read 20 pages').click();
  await page.keyboard.press('Escape');
  const done = page.getByRole('button', { name: 'Read 20 pages is done' });
  await expect(done).toBeVisible();
  await page.reload();
  await expect(done).toBeVisible();
  await expect.poll(() => page.evaluate(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0))).toBe(true);
  expect(await page.evaluate(() => document.fonts.load('20px Anton').then((f) => f.length))).toBeGreaterThan(0);
});

test('only the art of the active arc stays on the device', async ({ page }) => {
  await loadOnce(page);
  await page.evaluate(async () => (await caches.open('arc-art')).put('/game-of-life/arcs/old/hero.webp', new Response('old')));
  await page.reload();
  await expect.poll(() => keptArt(page)).toEqual(ACTIVE_ARC);
});

test('the game can be installed', async ({ page, request }) => {
  await page.goto('./');
  const href = await page.locator('link[rel=manifest]').evaluate((l: HTMLLinkElement) => l.href);
  const manifest = await (await request.get(href)).json();
  expect(manifest).toMatchObject({ name: 'Chapter: Life RPG', short_name: 'Chapter', display: 'standalone', start_url: '/game-of-life/' });
  const icons = [...manifest.icons.map((i: { src: string }) => i.src), await page.locator('link[rel=apple-touch-icon]').getAttribute('href')];
  expect(icons).toHaveLength(4);
  for (const src of icons) expect((await request.get(new URL(src, href).href)).headers()['content-type']).toBe('image/png');
});
