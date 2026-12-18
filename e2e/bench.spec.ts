import { expect, test } from '@playwright/test';

test('the scene bench is not in the production build', async ({ page }) => {
  await page.goto('./#bench');
  await expect(page.getByRole('button', { name: 'Play with the sample' })).toBeVisible();
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(page.locator('.bench')).toHaveCount(0);
});
