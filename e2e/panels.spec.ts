import { expect, type Page, test } from '@playwright/test';
import { openGame, settled } from './game';

const firstQuest = (page: Page) => page.locator('[data-page] .quest').first();
const inline = (page: Page, selector: string) => page.locator(selector).first().evaluate((node: HTMLElement) => node.style.transform);

test('a quest panel leans toward the mouse and straightens when the mouse leaves', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'A touch screen has no mouse to follow.');
  await openGame(page);
  // The windows open with a scale, so a box measured before they stand is in the wrong place.
  await settled(page);
  const box = (await firstQuest(page).boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.2, { steps: 3 });
  await expect(firstQuest(page)).toHaveAttribute('data-lean', '');
  expect(await firstQuest(page).evaluate((node: HTMLElement) => node.style.transform)).toMatch(/rotateY\(\d/);
  await page.mouse.move(5, 5, { steps: 3 });
  await expect(firstQuest(page)).not.toHaveAttribute('data-lean');
  expect(await firstQuest(page).evaluate((node: HTMLElement) => node.style.transform)).toBe('');
});

test('the panels of a new screen come in one after the other, then stand still', async ({ page }) => {
  await openGame(page);
  await page.getByRole('navigation').getByRole('link', { name: 'Shop' }).click();
  await expect.poll(() => inline(page, '[data-page] .reward')).not.toBe('');
  await expect.poll(() => inline(page, '[data-page] .reward'), { timeout: 3000 }).toBe('');
  // Its own transition is back too, so the lean still eases.
  expect(await page.locator('[data-page] .reward').first().evaluate((node: HTMLElement) => [node.style.opacity, node.style.transition])).toEqual(['', '']);
});

test('a panel coming in stands where the deal puts it, with no transition behind', async ({ page }) => {
  await openGame(page);
  for (const [name, panel] of [['Shop', '.reward'], ['Story', '.arc'], ['Today', '.quest']] as const) {
    await page.getByRole('navigation').getByRole('link', { name }).click();
    // At each frame of the deal, how far a panel stands from the place its own transform names.
    const lag = await page.evaluate((selector) => new Promise<number>((resolve) => {
      let most = 0;
      const end = performance.now() + 1200;
      const look = () => {
        for (const node of document.querySelectorAll<HTMLElement>(`[data-page] ${selector}`)) {
          if (!node.style.transform) continue;
          most = Math.max(most, Math.abs(new DOMMatrix(node.style.transform).m41 - new DOMMatrix(getComputedStyle(node).transform).m41));
        }
        if (performance.now() < end) requestAnimationFrame(look);
        else resolve(most);
      };
      requestAnimationFrame(look);
    }), panel);
    expect(lag, name).toBeLessThan(0.5);
  }
});

test('with reduced motion the panels do not move', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openGame(page);
  const box = (await firstQuest(page).boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.2, { steps: 3 });
  await page.getByRole('navigation').getByRole('link', { name: 'Shop' }).click();
  await expect(page.locator('[data-page] .reward').first()).toBeVisible();
  expect(await inline(page, '[data-page] .reward')).toBe('');
  expect(await page.locator('[data-lean]').count()).toBe(0);
});
