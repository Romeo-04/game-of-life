import { expect, type Locator, type Page, test } from '@playwright/test';
import { coins, openGame, stat } from './game';

const notice = (page: Page) => page.locator('.notice');
const close = (page: Page) => page.getByRole('button', { name: /^Dismiss: / });
const x = async (box: Locator) => (await box.boundingBox())!.x;

/** A finger on the phone, a mouse on the desktop. It starts in the middle of `on` and stays down until `up`. */
async function press(page: Page, on: Locator) {
  const touch = test.info().project.name === 'phone';
  const box = (await on.boundingBox())!;
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const cdp = touch ? await page.context().newCDPSession(page) : null;
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: { x: number; y: number }) => cdp!.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] });
  if (touch) await send('touchStart', from);
  else {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
  }
  return {
    async move(dx: number, dy = 0) {
      for (let i = 1; i <= 8; i += 1) {
        const at = { x: from.x + (dx * i) / 8, y: from.y + (dy * i) / 8 };
        if (touch) await send('touchMove', at);
        else await page.mouse.move(at.x, at.y);
      }
    },
    up: () => (touch ? send('touchEnd') : page.mouse.up()),
  };
}

/** Finishes a step of the path: it pays nothing, so no scene plays over the message. */
async function finishStep(page: Page) {
  await openGame(page);
  await page.getByRole('button', { name: 'Finish Choose one topic' }).click();
  await expect(notice(page)).toContainText('Choose one topic: done.');
  // The buttons of the message wait for the second tap of a double tap.
  await expect(close(page)).toBeEnabled();
}
const stepIsDone = (page: Page) => expect(page.getByRole('button', { name: 'Finish List five questions' })).toBeVisible();

for (const [side, dx] of [['left', -170], ['right', 170]] as const) {
  test(`a swipe to the ${side} removes the message and changes nothing else`, async ({ page }) => {
    await finishStep(page);
    const at = await x(notice(page));
    const finger = await press(page, notice(page));
    await finger.move(dx);
    // It moves with the finger. The first pixels only tell a swipe from a tap.
    expect(Math.abs((await x(notice(page))) - at - dx)).toBeLessThan(30);
    await finger.up();
    await expect(notice(page)).toHaveCount(0);
    await stepIsDone(page);
    await expect(coins(page, 340)).toBeVisible();
    await expect(stat(page, 'INT')).toHaveAccessibleName('INT, Mind, level 3, 435 XP');
  });
}

test('a short swipe that starts on Undo puts the message back and does not undo', async ({ page }) => {
  await finishStep(page);
  const at = await x(notice(page));
  const undo = page.getByRole('button', { name: /^Undo: / });
  const finger = await press(page, undo);
  await finger.move(-50);
  // A finger that rests before it lets go has no speed.
  await page.waitForTimeout(200);
  await finger.up();
  await expect.poll(() => x(notice(page))).toBe(at);
  await stepIsDone(page);
  await undo.click();
  await expect(page.getByRole('button', { name: 'Finish Choose one topic' })).toBeVisible();
});

test('the message stays while it is held, and its time starts again after that', async ({ page }) => {
  await finishStep(page);
  const finger = await press(page, notice(page));
  await finger.move(40);
  await page.clock.fastForward(30_000);
  await expect(notice(page)).toBeVisible();
  await page.waitForTimeout(200);
  await finger.up();
  await expect(notice(page)).toBeVisible();
  await page.clock.fastForward(10_000);
  await expect(notice(page)).toHaveCount(0);
});

test('the close button removes the message, and a double tap does not reach the page behind it', async ({ page }) => {
  await finishStep(page);
  await page.evaluate(() => {
    document.querySelector('.game')!.addEventListener('click', () => { document.title = 'The page got the tap'; });
  });
  await close(page).dblclick();
  await expect(notice(page)).toHaveCount(0);
  await expect(page).not.toHaveTitle('The page got the tap');
  await stepIsDone(page);
});

test('the keyboard can close the message', async ({ page }) => {
  await finishStep(page);
  await close(page).focus();
  await page.keyboard.press('Enter');
  await expect(notice(page)).toHaveCount(0);
  await stepIsDone(page);
});

test('with reduced motion a swipe still removes the message', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await finishStep(page);
  const finger = await press(page, notice(page));
  await finger.move(170);
  await finger.up();
  await expect(notice(page)).toHaveCount(0);
  await stepIsDone(page);
});

test('a swipe up on the message scrolls the page and keeps the message', async ({ page }) => {
  test.skip(test.info().project.name !== 'phone', 'A mouse does not scroll by dragging.');
  await finishStep(page);
  const at = await x(notice(page));
  const before = await page.evaluate(() => scrollY);
  const finger = await press(page, notice(page));
  await finger.move(0, -300);
  await finger.up();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before + 100);
  expect(await x(notice(page))).toBe(at);
});

test('a finger can catch the message on its way back, and it does not stay to one side', async ({ page }) => {
  await finishStep(page);
  const at = await x(notice(page));
  const first = await press(page, notice(page));
  await first.move(90);
  await page.waitForTimeout(200);
  // Stops the message at the start of its way back, so the second finger meets it there.
  await notice(page).evaluate((el) => {
    const { animate } = el;
    el.animate = (...args) => {
      const run = animate.apply(el, args);
      run.pause();
      return run;
    };
  });
  await first.up();
  await expect.poll(() => x(notice(page))).toBeGreaterThan(at + 50);
  await notice(page).evaluate((el) => { delete (el as Partial<Element>).animate; });
  await (await press(page, notice(page))).up();
  await expect.poll(() => x(notice(page))).toBe(at);
});

test('a swipe removes one message and leaves the other', async ({ page }) => {
  await finishStep(page);
  await page.getByRole('button', { name: 'Finish List five questions' }).click();
  await expect(notice(page)).toHaveCount(2);
  await expect(close(page).last()).toBeEnabled();
  const finger = await press(page, notice(page).first());
  await finger.move(-170);
  await finger.up();
  await expect(notice(page)).toHaveCount(1);
  await expect(notice(page)).toContainText('List five questions: done.');
});
