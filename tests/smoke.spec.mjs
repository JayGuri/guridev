import { test, expect } from '@playwright/test';
import { ROUTES, MISSING, PROJECT_IDS } from './routes.mjs';

// Fails the test on any console error or uncaught exception on the page.
function watchErrors(page) {
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

for (const path of ROUTES) {
  test(`${path} loads with no errors`, async ({ page }) => {
    const errors = watchErrors(page);
    const res = await page.goto(path);
    expect(res.status()).toBe(200);
    await expect(page.locator('h1').first()).toBeVisible();
    // Give the idle-time work (the 3D desk, the photo reels) its turn.
    await page.waitForLoadState('networkidle');
    await page.mouse.wheel(0, 2400);
    await page.waitForTimeout(800);
    expect(errors).toEqual([]);
  });
}

test('a missing page is a 404 that links to the write-ups', async ({ page }) => {
  const res = await page.goto(MISSING);
  expect(res.status()).toBe(404);
  await expect(page.getByRole('link', { name: 'Go to the home page' })).toBeVisible();
});

test('Ctrl + K opens the console, and a search opens a write-up', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  const input = page.getByRole('textbox', { name: 'Command' });
  // The shortcut listens from hydration, which can land after load: press
  // again only if the first press came too early.
  await expect(async () => {
    if (!(await input.isVisible())) await page.keyboard.press('Control+k');
    await expect(input).toBeFocused({ timeout: 1000 });
  }).toPass();
  await input.fill('cubepalm');
  await input.press('Enter');
  await page.locator('.con-line--link', { hasText: 'CubePalm' }).first().click();
  await expect(page).toHaveURL(/\/work\/cubepalm$/);
  await expect(page.getByRole('heading', { level: 1, name: 'CubePalm' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('the console runs commands on a write-up too', async ({ page }) => {
  await page.goto(`/work/${PROJECT_IDS[0]}`);
  await page.getByRole('button', { name: /Search/ }).click();
  const input = page.getByRole('textbox', { name: 'Command' });
  await expect(input).toBeFocused();
  await input.fill('whoami');
  await input.press('Enter');
  await expect(page.locator('.con-line--accent', { hasText: 'Jay Guri' })).toBeVisible();
  await input.press('Escape');
  await expect(input).not.toBeFocused();
});

test('/work lists every write-up and opens one', async ({ page }) => {
  await page.goto('/work');
  const cards = page.locator('.cs-index a');
  await expect(cards).toHaveCount(PROJECT_IDS.length);
  await cards.first().click();
  await expect(page).toHaveURL(new RegExp(`/work/${PROJECT_IDS[0]}$`));
});

test('a desk link keeps its place in the address', async ({ page }) => {
  await page.goto('/?screen=about#desk');
  await expect(page.locator('#desk')).toBeVisible();
  await expect(page).toHaveURL(/#desk$/);
});

test('? opens the keyboard shortcuts, and Esc closes them', async ({ page }) => {
  await page.goto('/work');
  const sheet = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await expect(async () => {
    if (!(await sheet.isVisible())) await page.keyboard.press('Shift+Slash');
    await expect(sheet).toBeVisible({ timeout: 1000 });
  }).toPass();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
});

test('the light theme switch is remembered', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open menu' }).click();
  const toggle = page.getByRole('switch', { name: 'Light theme' });
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await toggle.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.goto('/work');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('a write-up has breadcrumbs, also as structured data', async ({ page }) => {
  await page.goto(`/work/${PROJECT_IDS[0]}`);
  const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
  await expect(crumbs.getByRole('link')).toHaveText(['Home', 'Write-ups']);
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(ld.join('')).toContain('"BreadcrumbList"');
});

test('the 404 page has the site bar', async ({ page }) => {
  await page.goto(MISSING);
  await expect(page.getByRole('navigation', { name: 'Site' }).getByRole('link', { name: 'Write-ups' })).toBeVisible();
});

test('the packet in Research is really sealed: every flipped bit is refused', async ({ page }) => {
  test.slow();
  await page.goto('/');
  const verdict = page.locator('.bp-verdict');
  await verdict.scrollIntoViewIfNeeded();
  await expect(verdict).toHaveText('Accepted');
  await page.getByRole('button', { name: 'Flip a bit' }).click();
  await expect(verdict).toHaveText('Rejected');
  await page.getByRole('button', { name: 'Put it back' }).click();
  await expect(verdict).toHaveText('Accepted');
  await page.getByRole('button', { name: 'Try all 504' }).click();
  await expect(verdict).toHaveText('0 of 504 accepted', { timeout: 30000 });
});

test('the calendar opens at this month, and turns', async ({ page }) => {
  test.slow();
  await page.goto('/');
  const month = new Intl.DateTimeFormat('en-GB', { month: 'long', timeZone: 'Asia/Kolkata' }).format(new Date());
  const other = month === 'May' ? 'June' : 'May';
  await page.locator('#photography').scrollIntoViewIfNeeded();
  await expect(page.locator('.cal-name')).toContainText(month);
  await page.getByRole('button', { name: other.slice(0, 3), exact: true }).click();
  await expect(page.locator('.cal-name')).toHaveCount(1);
  await expect(page.locator('.cal-name')).toContainText(other);
});
