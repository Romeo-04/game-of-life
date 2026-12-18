import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import { questButton } from './game';

/** The address and key of the test build, set in `playwright.config.ts`. Made up: nothing leaves the test. */
const SERVER = 'https://sync.example.test';
const PLAYER = { email: 'mira.vale@example.test', password: 'made-up-test-password' };

const base64url = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** A fake Supabase project: password login and the events table, with the rules of the real one. */
function fakeServer() {
  const users = new Map([[PLAYER.email, { id: '7c5f3a52-1d43-4a8e-9b6f-2f4d8a1c0e01', password: PLAYER.password }]]);
  const tokens = new Map<string, string>();
  const rows: { seq: number; user: string; id: string; payload: unknown }[] = [];
  let seq = 0;
  let paused = false;
  const unknown: string[] = [];

  const connect = async (context: BrowserContext) => {
    await context.route(`${SERVER}/**`, async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const json = (status: number, body: unknown) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
      if (paused) return json(540, { message: 'Project paused' });
      if (url.pathname === '/auth/v1/token' && url.searchParams.get('grant_type') === 'password') {
        const { email, password } = request.postDataJSON() as { email: string; password: string };
        const user = users.get(email);
        if (!user || user.password !== password) return json(400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
        const exp = Math.floor(Date.now() / 1000) + 3600;
        const token = `${base64url({ alg: 'HS256', typ: 'JWT' })}.${base64url({ sub: user.id, role: 'authenticated', exp, email })}.test`;
        tokens.set(token, user.id);
        const body = { id: user.id, aud: 'authenticated', role: 'authenticated', email, app_metadata: {}, user_metadata: {}, created_at: '2027-01-01T00:00:00Z' };
        return json(200, { access_token: token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: `refresh-${user.id}`, user: body });
      }
      if (url.pathname === '/auth/v1/logout') return route.fulfill({ status: 204 });
      if (url.pathname === '/rest/v1/events') {
        const user = tokens.get(request.headers().authorization?.replace('Bearer ', '') ?? '');
        if (!user) return json(401, { code: 'PGRST301', message: 'JWT expired' });
        if (request.method() === 'POST') {
          for (const row of request.postDataJSON() as { user_id: string; id: string; payload: unknown }[]) {
            // The row rule: a player adds only their own events.
            if (row.user_id !== user) return json(403, { code: '42501', message: 'new row violates row-level security policy' });
            // The key (user_id, id) with "ignore duplicates".
            if (!rows.some((r) => r.user === user && r.id === row.id)) rows.push({ seq: (seq += 1), user, id: row.id, payload: row.payload });
          }
          return route.fulfill({ status: 201, body: '' });
        }
        const after = Number(url.searchParams.get('seq')?.replace('gt.', '') ?? 0);
        const limit = Number(url.searchParams.get('limit') ?? 1000);
        const page = rows.filter((r) => r.user === user && r.seq > after).toSorted((a, b) => a.seq - b.seq).slice(0, limit);
        return json(200, page.map(({ seq: s, payload }) => ({ seq: s, payload })));
      }
      unknown.push(`${request.method()} ${url.pathname}`);
      return json(404, { message: 'not in the fake' });
    });
  };
  return { connect, rows, unknown, pause: (on: boolean) => { paused = on; } };
}

const coinCount = async (page: Page) => Number((await page.getByRole('img', { name: /^\d+ coins$/ }).getAttribute('aria-label'))!.split(' ')[0]);
const totalLevel = (page: Page) => page.locator('.total b').first().textContent();

async function logInFromWelcome(page: Page) {
  await page.goto('./');
  await page.getByText('Playing on another device? Log in').click();
  await page.getByLabel('Email').fill(PLAYER.email);
  await page.getByLabel('Password').fill(PLAYER.password);
  await page.getByRole('button', { name: 'Log in' }).click();
}

test('a game played on two devices shows the same state on both', async ({ browser }) => {
  const server = fakeServer();
  const laptop = await browser.newContext();
  const phone = await browser.newContext();
  await server.connect(laptop);
  await server.connect(phone);
  const a = await laptop.newPage();
  const b = await phone.newPage();

  await logInFromWelcome(a);
  await expect(a.getByText(`Logged in as ${PLAYER.email}. Your account has no game yet.`)).toBeVisible();
  // There is no sample game in an account.
  await expect(a.getByRole('button', { name: 'Play with the sample' })).toHaveCount(0);
  await a.getByLabel('Your player name').fill('Mira Vale');
  await a.getByRole('button', { name: 'Start my game' }).click();
  await questButton(a, 'Read 20 pages').click();
  await expect(a.getByRole('button', { name: 'Read 20 pages is done' })).toBeVisible();
  await expect.poll(() => server.rows.length).toBeGreaterThanOrEqual(2);

  await logInFromWelcome(b);
  await expect(b.getByRole('button', { name: 'Read 20 pages is done' })).toBeVisible();
  await questButton(b, 'Train or walk 8,000 steps').click();
  await expect(b.getByRole('button', { name: 'Train or walk 8,000 steps is done' })).toBeVisible();

  await a.goto('./#settings');
  await a.getByRole('button', { name: 'Sync now' }).click();
  await expect(a.getByRole('status').filter({ hasText: 'Synced.' })).toBeVisible();
  await a.goto('./#today');
  await expect(a.getByRole('button', { name: 'Train or walk 8,000 steps is done' })).toBeVisible();
  expect(await coinCount(a)).toBe(await coinCount(b));
  expect(await totalLevel(a)).toBe(await totalLevel(b));
  expect(server.unknown).toEqual([]);
  await laptop.close();
  await phone.close();
});

test('a wrong password says so and opens nothing', async ({ browser }) => {
  const server = fakeServer();
  const context = await browser.newContext();
  await server.connect(context);
  const page = await context.newPage();
  await page.goto('./');
  await page.getByText('Playing on another device? Log in').click();
  await page.getByLabel('Email').fill(PLAYER.email);
  await page.getByLabel('Password').fill('not-the-password');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('alert')).toHaveText('The email or the password is wrong.');
  await expect(page.getByRole('button', { name: 'Play with the sample' })).toBeVisible();
  await context.close();
});

test('the game of this device moves into an empty account, and a paused server keeps it playable', async ({ browser }) => {
  const server = fakeServer();
  const context = await browser.newContext();
  await server.connect(context);
  const page = await context.newPage();
  await page.goto('./');
  await page.getByLabel('Your player name').fill('Mira Vale');
  await page.getByRole('button', { name: 'Start my game' }).click();
  await questButton(page, 'Read 20 pages').click();
  await expect(page.getByRole('button', { name: 'Read 20 pages is done' })).toBeVisible();
  const coins = await coinCount(page);

  await page.goto('./#settings');
  await page.getByLabel('Email').fill(PLAYER.email);
  await page.getByLabel('Password').fill(PLAYER.password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.getByRole('button', { name: 'Move the game on this device into my account' }).click();
  await expect(page.getByRole('button', { name: 'Read 20 pages is done' })).toBeVisible();
  expect(await coinCount(page)).toBe(coins);
  await expect.poll(() => server.rows.length).toBeGreaterThanOrEqual(2);

  server.pause(true);
  await questButton(page, 'Train or walk 8,000 steps').click();
  await expect(page.getByRole('button', { name: 'Train or walk 8,000 steps is done' })).toBeVisible();
  await page.goto('./#settings');
  await expect(page.getByRole('status').filter({ hasText: 'The server cannot be reached now.' })).toBeVisible();
  expect(server.unknown).toEqual([]);
  await context.close();
});
