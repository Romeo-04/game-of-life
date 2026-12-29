import { expect, type Page, test } from '@playwright/test';
import { go, openGame, PLAYED, questButton, settled, stat, TODAY } from './game';

async function openQuests(page: Page): Promise<void> {
  await openGame(page);
  await go(page, 'Quests');
  await settled(page);
}
/** From Today. The rows move while the screen opens, and a click on a moving check box can miss it. */
async function changeQuests(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Change quests' }).click();
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Quests' })).toHaveAttribute('aria-current', 'page');
  await settled(page);
}
const goToday = (page: Page) => page.getByRole('navigation').getByRole('link', { name: 'Today' }).click();
const onToday = (page: Page, title: string) => page.getByRole('checkbox', { name: `Show ${title} on Today` });
const form = (page: Page, name = 'New quest') => page.getByRole('dialog', { name });
const group = (page: Page, name: string) => page.getByRole('region', { name });

test('the player adds a daily quest, finishes it and keeps it after a reload', async ({ page }) => {
  await openQuests(page);
  await onToday(page, 'Read 20 pages').uncheck();
  await page.getByRole('button', { name: 'Add quest' }).click();
  await form(page).getByLabel('What will you do?').fill('Draw for 15 minutes');
  await form(page).getByRole('radio', { name: 'CHA Social' }).check();
  await form(page).getByRole('radio', { name: '+25' }).check();
  await form(page).getByRole('button', { name: 'Add quest' }).click();
  await expect(form(page)).toBeHidden();
  await expect(onToday(page, 'Draw for 15 minutes')).toBeChecked();
  await goToday(page);
  await questButton(page, 'Draw for 15 minutes').click();
  await expect(stat(page, 'CHA')).toHaveAccessibleName('CHA, Social, level 1, 85 XP');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Draw for 15 minutes is done' })).toBeVisible();
});

test('a new daily quest waits when Today is full', async ({ page }) => {
  await openQuests(page);
  await page.getByRole('button', { name: 'Add quest' }).click();
  await page.keyboard.type('Draw for 15 minutes');
  await page.keyboard.press('Enter');
  await expect(onToday(page, 'Draw for 15 minutes')).not.toBeChecked();
  await expect(onToday(page, 'Draw for 15 minutes')).toBeDisabled();
});

test('the XP sizes follow how often a quest repeats', async ({ page }) => {
  await openQuests(page);
  await page.getByRole('button', { name: 'Add quest' }).click();
  await form(page).getByLabel('What will you do?').fill('Run a first race');
  await form(page).getByRole('radio', { name: 'Chapter' }).check();
  await expect(form(page).getByRole('radio', { name: /^\+/ })).toHaveCount(3);
  await form(page).getByRole('radio', { name: '+300' }).check();
  await form(page).getByRole('button', { name: 'Add quest' }).click();
  await expect(group(page, 'Story path')).toContainText('Run a first race');
  await goToday(page);
  // Another chapter comes first, so this one waits.
  await page.getByText('Later on your path (1)').click();
  await expect(page.getByRole('button', { name: 'Do Run a first race now' })).toBeVisible();
});

test('a quest needs a name, and the form stays open', async ({ page }) => {
  await openQuests(page);
  await page.getByRole('button', { name: 'Add quest' }).click();
  await form(page).getByRole('button', { name: 'Add quest' }).click();
  await expect(form(page).getByRole('alert')).toHaveText('Write a name for the quest.');
  await form(page).getByRole('button', { name: 'Cancel' }).click();
  await expect(form(page)).toBeHidden();
  await expect(group(page, 'Daily').getByRole('listitem')).toHaveCount(5);
});

test('an edit changes the quest and keeps the XP that was earned', async ({ page }) => {
  await openGame(page);
  await questButton(page, 'Train or walk 8,000 steps').click();
  await changeQuests(page);
  await page.getByRole('button', { name: 'Edit Train or walk 8,000 steps' }).click();
  await form(page, 'Edit quest').getByLabel('What will you do?').fill('Walk 5,000 steps');
  await form(page, 'Edit quest').getByRole('radio', { name: '+10' }).check();
  await form(page, 'Edit quest').getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('status')).toContainText('Quest changed: Walk 5,000 steps.');
  await goToday(page);
  await expect(page.getByRole('button', { name: 'Walk 5,000 steps is done' })).toBeVisible();
  await expect(stat(page, 'STR')).toHaveAccessibleName('STR, Body, level 2, 200 XP');
});

test('a removed quest leaves Today, and undo brings it back', async ({ page }) => {
  await openQuests(page);
  await page.getByRole('button', { name: 'Remove Read 20 pages' }).click();
  await expect(onToday(page, 'Read 20 pages')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(onToday(page, 'Read 20 pages')).toBeChecked();
  // A faster second tap counts as a double tap.
  await page.waitForTimeout(700);
  await page.getByRole('button', { name: 'Remove Read 20 pages' }).click();
  await goToday(page);
  await expect(questButton(page, 'Read 20 pages')).toHaveCount(0);
});

test('a double tap removes one quest', async ({ page }) => {
  await openQuests(page);
  await page.getByRole('button', { name: 'Remove Read 20 pages' }).dblclick();
  await expect(group(page, 'Daily').getByRole('listitem')).toHaveCount(4);
});

test('a double tap adds one quest', async ({ page }) => {
  await openQuests(page);
  await page.getByRole('button', { name: 'Add quest' }).click();
  await form(page).getByLabel('What will you do?').fill('Draw for 15 minutes');
  await form(page).getByRole('button', { name: 'Add quest' }).dblclick();
  await expect(group(page, 'Daily').getByRole('listitem')).toHaveCount(6);
});

test('the player chooses other quests for Today and they stay after a reload', async ({ page }) => {
  await openGame(page);
  await changeQuests(page);
  await expect(onToday(page, 'Message one friend')).toBeDisabled();
  await onToday(page, 'Read 20 pages').uncheck();
  await onToday(page, 'Write 3 journal lines').uncheck();
  await onToday(page, 'Message one friend').check();
  await onToday(page, 'Finish one course chapter').check();
  await page.reload();
  await goToday(page);
  await expect(questButton(page, 'Message one friend')).toBeVisible();
  await expect(questButton(page, 'Finish one course chapter')).toBeVisible();
  await expect(questButton(page, 'Read 20 pages')).toHaveCount(0);
});

test('the form keeps the text when a new day started', async ({ page }) => {
  await openQuests(page);
  await page.getByRole('button', { name: 'Add quest' }).click();
  await form(page).getByLabel('What will you do?').fill('Draw for 15 minutes');
  await page.clock.setSystemTime(new Date('2027-03-11T08:00:00+09:00'));
  await form(page).getByRole('button', { name: 'Add quest' }).click();
  await expect(form(page).getByRole('alert')).toContainText('A new day started');
  await form(page).getByRole('button', { name: 'Add quest' }).click();
  await expect(group(page, 'Daily')).toContainText('Draw for 15 minutes');
});

test('the longest name fits the display', async ({ page }) => {
  const title = 'W'.repeat(60);
  const quest = { id: 'long', title, stat: 'INT', xp: 10, cadence: 'daily' } as const;
  await openGame(page, [
    ...PLAYED,
    { id: 'set', localDate: TODAY, occurredAt: `${TODAY}T00:10:00.000Z`, type: 'quest_set', quest },
    { id: 'plan', localDate: TODAY, occurredAt: `${TODAY}T00:20:00.000Z`, type: 'day_planned', questIds: ['long'] },
  ]);
  const extra = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await settled(page);
  expect(await extra()).toBe(0);
  await changeQuests(page);
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await settled(page);
  expect(await extra()).toBe(0);
  await page.getByRole('button', { name: `Edit ${title}` }).click();
  expect(await page.getByRole('dialog').evaluate((d) => d.scrollWidth - d.clientWidth)).toBe(0);
});
