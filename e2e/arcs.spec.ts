import { expect, type Page, test } from '@playwright/test';
import type { GameEvent } from '../src/game/types';
import { openGame, PLAYED, questButton, settled, stat } from './game';

/** The player of the other tests, but 10 XP before total level 8, where Blue Edge starts. */
const ALMOST_EDGE = PLAYED.map((e) => (e.type === 'quest_done' && e.id === 'wis' ? { ...e, quest: { ...e.quest, xp: 90 } } : e));
/** The same player later, at total level 13, where Violet Hour starts. */
const later = (e: GameEvent): GameEvent => (e.type === 'quest_done' && e.id === 'int-1' ? { ...e, quest: { ...e.quest, xp: 1600 } } : e);
const VIOLET = PLAYED.map(later);
const ALMOST_VIOLET = ALMOST_EDGE.map(later);
/** Later again, at total level 20, where Red Page starts. */
const latest = (e: GameEvent): GameEvent => (e.type === 'quest_done' && e.id === 'int-1' ? { ...e, quest: { ...e.quest, xp: 3665 } } : e);
const RED = PLAYED.map(latest);
const ALMOST_RED = ALMOST_EDGE.map(latest);
/** Ten INT levels later, at total level 30, where Full Colour starts. */
const last = (e: GameEvent): GameEvent => (e.type === 'quest_done' && e.id === 'int-1' ? { ...e, quest: { ...e.quest, xp: 6665 } } : e);
const COLOUR = PLAYED.map(last);
const ALMOST_COLOUR = ALMOST_EDGE.map(last);
const LOOKS = [
  { name: 'First Draft', arc: 'draft', log: ALMOST_EDGE },
  { name: 'Blue Edge', arc: 'edge', log: PLAYED },
  { name: 'Violet Hour', arc: 'violet', log: VIOLET },
  { name: 'Red Page', arc: 'red', log: RED },
  { name: 'Full Colour', arc: 'colour', log: COLOUR },
];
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

/** The Full Colour awakening shows one panel of each earlier arc, so its pack keeps these too. */
const BORROWED: Record<string, string[]> = {
  colour: ['draft/panel-str.webp', 'edge/panel-int.webp', 'violet/panel-wis.webp', 'red/panel-cha.webp'],
};

for (const { name, arc, log } of LOOKS) {
  test(`the first load in ${name} fetches only the art of its own pack`, async ({ page }) => {
    await openGame(page, log);
    // The start screen kept the art of First Draft. Empty the cache, so this load starts with none.
    await page.evaluate(() => caches.delete('arc-art'));
    const asked = new Set<string>();
    page.on('request', (request) => {
      const file = /\/arcs\/(.+)$/.exec(new URL(request.url()).pathname)?.[1];
      if (file) asked.add(file);
    });
    await page.reload();
    await expect(page.locator('.scene-art')).toBeVisible();
    expect(await look(page)).toBe(arc);
    await page.waitForLoadState('networkidle');
    const other = [...asked].filter((file) => !file.startsWith(`${arc}/`)).toSorted();
    expect(other).toEqual((BORROWED[arc] ?? []).toSorted());
  });
}

test('the quest that opens an arc plays only the awakening, then the look changes', async ({ page }) => {
  await openGame(page, ALMOST_EDGE);
  expect(await look(page)).toBe('draft');
  await questButton(page, 'Write 3 journal lines').click();
  await expect(page.getByRole('dialog', { name: AWAKENING })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  expect(await look(page)).toBe('edge');
});

for (const { name, log } of [{ name: 'Blue Edge', log: ALMOST_EDGE }, { name: 'Violet Hour', log: ALMOST_VIOLET }, { name: 'Red Page', log: ALMOST_RED }, { name: 'Full Colour', log: ALMOST_COLOUR }]) {
  test(`the awakening of ${name} starts from the page in its old look`, async ({ page }) => {
    await openGame(page, log);
    const lettering = (root: string) => page.evaluate((from) => ['.tagline', 'h2', '.quest h3', '.finish'].map((part) => {
      const { color, backgroundColor, fontFamily, fontWeight, letterSpacing } = getComputedStyle(document.querySelector(`${from} ${part}`)!);
      return { part, color, backgroundColor, fontFamily, fontWeight, letterSpacing };
    }), root);
    const before = await lettering('[data-page]');
    await questButton(page, 'Write 3 journal lines').click();
    await expect(page.locator('.stage .fx-page').first()).toBeAttached();
    expect(await lettering('.stage .fx-page')).toEqual(before);
  });
}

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

test('the device remembers a seen awakening after a reload', async ({ page }) => {
  await openGame(page, ALMOST_EDGE);
  await questButton(page, 'Write 3 journal lines').click();
  await expect(page.getByRole('dialog', { name: AWAKENING })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /^Undo/ }).click();
  await expect.poll(() => look(page)).toBe('draft');
  await page.reload();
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

for (const { name, arc, log } of LOOKS) {
  test(`${name}: a page turn covers the change of screen and leaves nothing behind`, async ({ page }) => {
    await openGame(page, log);
    expect(await look(page)).toBe(arc);
    await page.getByRole('link', { name: 'Shop' }).click();
    await expect(page.locator('.turn > *').first()).toBeAttached();
    await expect(page.getByRole('link', { name: 'Shop' })).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('.turn:empty')).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  });

  test(`${name}: the quest clear shows no copy of the menu inside the quest panel`, async ({ page }) => {
    await openGame(page, log);
    const shown = await page.evaluate(async () => {
      const button = document.querySelector<HTMLElement>('[aria-label="Finish Train or walk 8,000 steps"]')!;
      button.scrollIntoView({ block: 'center' });
      button.click();
      const panel = document.querySelector('.stage-panel')!;
      const frame = () => new Promise(requestAnimationFrame);
      while (!panel.firstChild) await frame();
      const area = panel.getBoundingClientRect();
      const cross = (one: DOMRect, two: DOMRect) => Math.min(one.bottom, two.bottom) - Math.max(one.top, two.top) > 1 && Math.min(one.right, two.right) - Math.max(one.left, two.left) > 1;
      const seen = (nav: Element) => {
        if (!cross(nav.getBoundingClientRect(), area)) return false;
        // A box that cuts off its overflow hides the menu wherever the box moves, so measure it at rest.
        const moved: [HTMLElement, string][] = [];
        for (let box = nav.parentElement; box && box !== panel; box = box.parentElement) {
          if (box.style.transform) { moved.push([box, box.style.transform]); box.style.transform = 'none'; }
        }
        const menu = nav.getBoundingClientRect();
        let shown = true;
        for (let box = nav.parentElement; box && box !== panel; box = box.parentElement) {
          if (getComputedStyle(box).overflow !== 'visible' && !cross(menu, box.getBoundingClientRect())) shown = false;
        }
        for (const [box, transform] of moved) box.style.transform = transform;
        return shown;
      };
      let menus = 0;
      for (; panel.firstChild; await frame()) menus += [...panel.querySelectorAll('nav')].filter(seen).length;
      return menus;
    });
    expect(shown).toBe(0);
  });

  test(`${name}: a trail follows the pointer and then disappears`, async ({ page }) => {
    await openGame(page, log);
    await page.mouse.move(120, 300);
    await page.mouse.move(220, 360, { steps: 5 });
    await expect(page.locator('.trail canvas')).toHaveCount(1);
    await expect(page.locator('.trail:empty')).toHaveCount(1);
  });

  test(`${name}: with reduced motion there is no page turn and no trail`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openGame(page, log);
    await page.mouse.move(120, 300);
    await page.mouse.move(220, 360, { steps: 5 });
    await page.getByRole('link', { name: 'Shop' }).click();
    expect(await emptyLayers(page)).toBe(2);
    await expect(page.getByRole('link', { name: 'Shop' })).toHaveAttribute('aria-current', 'page');
  });
}

/** Pixels that differ clearly between two pictures of one size. A change of a few colour levels is not ink. */
const inkChanged = (page: Page, a: Buffer, b: Buffer) => page.evaluate(async ([first, second]) => {
  const pixels = async (png: string) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    return context.getImageData(0, 0, image.width, image.height).data;
  };
  const [x, y] = await Promise.all([pixels(first), pixels(second)]);
  let changed = 0;
  for (let i = 0; i < x.length; i += 4) {
    const gap = [0, 1, 2].map((channel) => Math.abs((x[i + channel] ?? 0) - (y[i + channel] ?? 0)));
    if (Math.max(...gap) > 32) changed++;
  }
  return changed;
}, [a.toString('base64'), b.toString('base64')] as const);

test('Full Colour keeps the tails of p and g in a quest title', async ({ page }) => {
  // Still frames, so that the two pictures differ only in what the title box cuts off.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openGame(page, COLOUR);
  const title = page.locator('.quest h3', { hasText: 'Read 20 pages' });
  await title.scrollIntoViewIfNeeded();
  const box = (await title.boundingBox())!;
  const clip = { x: box.x - 10, y: box.y - 16, width: box.width + 20, height: box.height + 32 };
  const cut = await page.screenshot({ clip });
  await title.evaluate((node) => { node.style.overflow = 'visible'; });
  expect(await inkChanged(page, cut, await page.screenshot({ clip }))).toBe(0);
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

test('the arc effects fit the screen again after it turns', async ({ page }) => {
  await openGame(page);
  /** Every canvas of the effect has the shape of the screen, so its drawing lies where the art does. */
  const fit = () => page.evaluate(() => {
    const host = document.querySelector('.scene-ambient');
    const canvases = [...(host?.querySelectorAll('canvas') ?? [])];
    return !!host && canvases.length > 0 && canvases.every((canvas) => Math.abs(canvas.width / canvas.height - host.clientWidth / host.clientHeight) < 0.02);
  });
  await expect.poll(fit).toBe(true);
  const { width, height } = page.viewportSize()!;
  await page.setViewportSize({ width: height, height: width });
  await expect.poll(fit).toBe(true);
});

test('the arc effects keep running under a level-up and after it', async ({ page }) => {
  await openGame(page);
  await page.evaluate(() => { for (const canvas of document.querySelectorAll('.scene-ambient canvas')) canvas.setAttribute('data-first', ''); });
  await questButton(page, 'Read 20 pages').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  // Nothing tells when an effect would start again, so wait longer than the scene waits for a new size.
  await page.waitForTimeout(600);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.waitForTimeout(600);
  expect(await page.locator('.scene-ambient canvas').count()).toBeGreaterThan(0);
  expect(await page.locator('.scene-ambient canvas:not([data-first])').count()).toBe(0);
});

test('a piece of the level-up draws only the windows it shows, and every window keeps its place', async ({ page }) => {
  await openGame(page);
  await settled(page);
  await questButton(page, 'Read 20 pages').click();
  await expect(page.locator('.edge-scene .fx-page').first()).toBeAttached();
  const windows = await page.evaluate(() => {
    const live = [...document.querySelector('[data-page]')!.querySelectorAll<HTMLElement>('.win')];
    const place = (win: HTMLElement) => [win.offsetLeft, win.offsetTop, win.offsetWidth, win.offsetHeight].join();
    return [...document.querySelectorAll<HTMLElement>('.edge-scene .fx-page')].flatMap((piece) => {
      const corners = [...piece.style.clipPath.matchAll(/(-?[\d.]+)px (-?[\d.]+)px/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
      const xs = corners.map((c) => c[0]);
      const ys = corners.map((c) => c[1]);
      return [...piece.querySelectorAll<HTMLElement>('.win')].map((win, i) => {
        const shown = live[i]!.getBoundingClientRect();
        return {
          skipped: win.style.contentVisibility === 'hidden',
          inside: shown.left < Math.max(...xs) && shown.right > Math.min(...xs) && shown.top < Math.max(...ys) && shown.bottom > Math.min(...ys),
          moved: place(win) !== place(live[i]!),
        };
      });
    });
  });
  expect(windows.filter((win) => win.moved)).toEqual([]);
  expect(windows.filter((win) => win.skipped && win.inside)).toEqual([]);
  expect(windows.filter((win) => win.skipped).length).toBeGreaterThan(0);
});

for (const [label, arc] of [['Arc 1: First Draft', 'draft'], ['Arc 2: Blue Edge', 'edge'], ['Arc 3: Violet Hour', 'violet'], ['Arc 4: Red Page', 'red'], ['Arc 5: Full Colour', 'colour']] as const) {
  const name = label.slice(7);
  test(`${name} can be replayed from Full Colour`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    await openGame(page, COLOUR);
    await page.goto('./#story');
    await page.getByRole('button', { name: `Replay ${name}` }).click();
    const scene = page.getByRole('dialog', { name: label });
    await expect(scene).toBeVisible();
    await expect(scene).toHaveAttribute('data-arc', arc);
    await expect(scene.locator('canvas').first()).toBeAttached();
    await expect(scene).toBeHidden({ timeout: 20_000 });
    expect(errors).toEqual([]);
  });
}
