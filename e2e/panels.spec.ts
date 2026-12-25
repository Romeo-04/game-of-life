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
  expect(await page.locator('[data-page] .reward').first().evaluate((node: HTMLElement) => node.style.opacity)).toBe('');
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
