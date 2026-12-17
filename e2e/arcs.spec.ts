import { expect, type Page, test } from '@playwright/test';
import { openGame, PLAYED, questButton, stat } from './game';

/** The player of the other tests, but 10 XP before total level 8, where Blue Edge starts. */
const ALMOST_EDGE = PLAYED.map((e) => (e.type === 'quest_done' && e.id === 'wis' ? { ...e, quest: { ...e.quest, xp: 90 } } : e));
const AWAKENING = 'Level up. WIS is now level 2. Total level 8. A new arc starts: Blue Edge.';
const look = (page: Page) => page.evaluate(() => document.documentElement.dataset.arc);
const emptyLayers = (page: Page) => page.locator('.turn:empty, .trail:empty').count();

test('a new player starts in First Draft', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Play with the sample' }).click();
  await expect(page.getByRole('heading', { name: 'Make a mark. Try again.' })).toBeVisible();
  expect(await look(page)).toBe('draft');
});

test('a later arc opens without the art of First Draft', async ({ page }) => {
  await openGame(page);
  const asked: string[] = [];
  page.on('request', (request) => asked.push(request.url()));
  await page.reload();
  await expect(page.getByRole('heading', { name: 'The work becomes the weapon.' })).toBeVisible();
  expect(await look(page)).toBe('edge');
  expect(asked.filter((url) => url.includes('/arcs/draft/'))).toEqual([]);
});

test('the quest that opens an arc plays only the awakening, then the look changes', async ({ page }) => {
  await openGame(page, ALMOST_EDGE);
  expect(await look(page)).toBe('draft');
  await questButton(page, 'Write 3 journal lines').click();
  await expect(page.getByRole('dialog', { name: AWAKENING })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  expect(await look(page)).toBe('edge');
});

test('undo brings the old look back, and the awakening does not play twice', async ({ page }) => {
  await openGame(page, ALMOST_EDGE);
  await questButton(page, 'Write 3 journal lines').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Undo/ }).click();
  await expect.poll(() => look(page)).toBe('draft');
  await questButton(page, 'Write 3 journal lines').click();
  await expect(page.getByRole('dialog', { name: 'Level up. WIS is now level 2. Total level 8.', exact: true })).toBeVisible();
});

test('the old look stays until the new art is loaded', async ({ page }) => {
  let send = () => {};
  const loaded = new Promise<void>((resolve) => { send = resolve; });
  await page.route('**/arcs/edge/*.webp', async (route) => { await loaded; await route.continue(); });
  await openGame(page, ALMOST_EDGE);
  await questButton(page, 'Write 3 journal lines').click();
  await expect(stat(page, 'WIS')).toHaveAccessibleName('WIS, Spirit, level 2, 100 XP');
  await page.waitForTimeout(500);
  expect(await look(page)).toBe('draft');
  await expect(page.getByRole('dialog')).toBeHidden();
  send();
  await expect(page.getByRole('dialog', { name: AWAKENING })).toBeVisible();
  expect(await look(page)).toBe('edge');
});

test('art that never comes does not stop the awakening', async ({ page }) => {
  await page.route('**/arcs/edge/*.webp', (route) => route.abort());
  await openGame(page, ALMOST_EDGE);
  await questButton(page, 'Write 3 journal lines').click();
  await expect(page.getByRole('dialog', { name: AWAKENING })).toBeVisible();
});

test('a page turn covers the change of screen and leaves nothing behind', async ({ page }) => {
  await openGame(page, ALMOST_EDGE);
  await page.getByRole('link', { name: 'Shop' }).click();
  await expect(page.locator('.turn canvas')).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Shop' })).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.turn:empty')).toHaveCount(1);
});

test('the quest clear shows no copy of the menu inside the quest panel', async ({ page }) => {
  await openGame(page, ALMOST_EDGE);
  const shown = await page.evaluate(async () => {
    const button = document.querySelector<HTMLElement>('[aria-label="Finish Train or walk 8,000 steps"]')!;
    button.scrollIntoView({ block: 'center' });
    button.click();
    const panel = document.querySelector('.stage-panel')!;
    while (!panel.querySelector('nav')) await new Promise(requestAnimationFrame);
    const area = panel.getBoundingClientRect();
    return [...panel.querySelectorAll('nav')].some((nav) => {
      const menu = nav.getBoundingClientRect();
      return menu.height > 0 && menu.bottom > area.top + 1 && menu.top < area.bottom - 1;
    });
  });
  expect(shown).toBe(false);
});

test('two fast page turns end on the last screen', async ({ page }) => {
  await openGame(page, ALMOST_EDGE);
  await page.evaluate(() => { window.location.hash = '#shop'; setTimeout(() => { window.location.hash = '#story'; }, 80); });
  await expect(page.getByRole('link', { name: 'Story' })).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.turn:empty')).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Story' })).toHaveAttribute('aria-current', 'page');
});

test('a scene ends when the player leaves the screen', async ({ page }) => {
  await openGame(page, ALMOST_EDGE);
  const left = await page.evaluate(async () => {
    document.querySelector<HTMLElement>('[aria-label="Finish Train or walk 8,000 steps"]')!.click();
    window.location.hash = '#shop';
    const scene = document.querySelector('.stage-panel')!;
    const shop = document.querySelector('nav a[href="#shop"]')!;
    while (!shop.hasAttribute('aria-current')) await new Promise(requestAnimationFrame);
    await new Promise((resolve) => { setTimeout(resolve, 50); });
    return scene.childElementCount;
  });
  expect(left).toBe(0);
});

test('the pencil follows the pointer and then disappears', async ({ page }) => {
  await openGame(page, ALMOST_EDGE);
  await page.mouse.move(120, 300);
  await page.mouse.move(220, 360, { steps: 5 });
  await expect(page.locator('.trail canvas')).toHaveCount(1);
  await expect(page.locator('.trail:empty')).toHaveCount(1);
});

test('with reduced motion there is no page turn and no pencil', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openGame(page, ALMOST_EDGE);
  await page.mouse.move(120, 300);
  await page.mouse.move(220, 360, { steps: 5 });
  await page.getByRole('link', { name: 'Shop' }).click();
  expect(await emptyLayers(page)).toBe(2);
  await expect(page.getByRole('link', { name: 'Shop' })).toHaveAttribute('aria-current', 'page');
});

test('First Draft can be replayed from another look', async ({ page }) => {
  await openGame(page);
  await page.goto('./#story');
  await page.getByRole('button', { name: 'Replay First Draft' }).click();
  const scene = page.getByRole('dialog', { name: 'Arc 1: First Draft' });
  await expect(scene).toBeVisible();
  await expect(scene).toHaveAttribute('data-arc', 'draft');
  await expect(scene).toBeHidden({ timeout: 10_000 });
});
