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
  // A third of a second on a real GPU; several when parallel workers draw the hero in software.
  await expect(page).toHaveURL(/\/work\/cubepalm$/, { timeout: 20_000 });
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

// The desk is dark in either theme, so the header goes dark over it and only
// over it. SKY_SCRIPT also marks <html> with data-band, which once kept the
// header dark over every section below.
test('the header takes the light theme past the desk', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const root = page.locator('html');
  const header = page.locator('.staggered-menu-header');
  const jump = (to) => page.evaluate((t) => window.__lenis.scrollTo(t, { immediate: true, force: true }), to);
  await page.waitForFunction(() => window.__lenis);
  await jump('#contact');
  await expect(root).not.toHaveAttribute('data-band', /./);
  await expect(header).toHaveCSS('color-scheme', 'light');
  await jump(0);
  await expect(root).toHaveAttribute('data-band', 'dark');
});

// With reduced motion a dialog must still take focus as it opens: the console
// once did not, and then Escape could not close it.
test('with reduced motion, the console and menu take focus and Escape closes them', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.waitForFunction(() => window.__lenis);
  await page.keyboard.press('Control+k');
  await expect(page.locator('#con-input')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Console' })).toBeHidden();
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.locator('#staggered-menu-panel a').first()).toBeFocused();
});

test('the menu survives a quick open and close', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__lenis);
  const toggle = page.getByRole('button', { name: /menu/i });
  const panel = page.locator('#staggered-menu-panel');
  await toggle.click();
  await page.waitForTimeout(80);
  await toggle.click();
  await expect(panel).toHaveAttribute('inert', '');
  await expect(panel).toBeHidden();
  await expect(page.locator('html')).not.toHaveClass(/scroll-locked/);
  await page.mouse.move(400, 400);
  await page.mouse.wheel(0, 600);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
});

test('the home page names the site, the person and the paper for search engines', async ({ page }) => {
  await page.goto('/');
  const graph = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())['@graph'];
  expect(graph.map((x) => x['@type'])).toEqual(['WebSite', 'ProfilePage', 'Person', 'ScholarlyArticle']);
  expect((await page.request.get(new URL(graph[2].image).pathname)).status()).toBe(200);
});

// The dots have to give way to the real photograph, and the viewer has to be
// over the header, whose buttons once covered its Close.
test('a photograph on the globe opens, steps and closes', async ({ page }) => {
  test.slow(); // the globe is drawn on the CPU in headless runs
  const errors = watchErrors(page);
  await page.goto('/');
  await page.waitForFunction(() => window.__lenis);
  await page.evaluate(() => window.__lenis.scrollTo('#photography', { immediate: true, force: true }));
  const globe = page.locator('.infinite-menu');
  await expect(globe).toBeVisible({ timeout: 30_000 });
  await globe.focus();
  await page.keyboard.press('Enter');
  const viewer = page.locator('.lb');
  await expect(viewer).toBeVisible();
  await expect(page.locator('.lb-img')).toHaveAttribute('data-real', 'true', { timeout: 30_000 });
  const first = await viewer.getAttribute('aria-label');
  await page.keyboard.press('ArrowRight');
  await expect(viewer).not.toHaveAttribute('aria-label', first);
  await expect(page.locator('.lb-img')).toHaveAttribute('data-real', 'true', { timeout: 30_000 });
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(viewer).toBeHidden({ timeout: 30_000 });
  await expect(globe).toBeFocused();
  expect(errors).toEqual([]);
});

// On a phone the desk is still the desk: a full screen of it, each monitor a tap away,
// and what is on it a second tap away. It was once a list of cards under a picture.
test.describe('the desk on a phone', () => {
  test.use({ viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true });

  test('sits down at a monitor, opens it and closes it again', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = watchErrors(page);
    await page.goto('/');
    const desk = page.locator('#desk.desk--pocket');
    await expect(desk).toBeAttached();
    await page.evaluate(() => window.scrollTo(0, document.getElementById('desk').offsetTop + 4));
    await expect(desk.locator('.desk-mount')).toBeAttached();
    await desk.getByRole('button', { name: 'Projects', exact: true }).tap();
    const card = desk.locator('.pocket-card[data-show]');
    await expect(card.getByRole('heading', { name: 'CubePalm' })).toBeVisible({ timeout: 30_000 });
    await card.getByRole('button', { name: 'Next' }).tap();
    await expect(card.getByRole('heading', { name: 'Safarnama' })).toBeVisible({ timeout: 30_000 });
    await card.getByRole('button', { name: 'Read more' }).tap();
    const sheet = page.getByRole('dialog', { name: 'Projects' });
    await expect(sheet.getByRole('heading', { name: 'Safarnama' })).toBeVisible();
    await sheet.getByRole('tab', { name: 'CubePalm' }).tap();
    await expect(sheet.getByRole('heading', { name: 'CubePalm' })).toBeVisible();
    await sheet.getByRole('button', { name: 'Close, back to the desk' }).tap();
    await expect(sheet).toBeHidden();
    await expect(card.getByRole('heading', { name: 'CubePalm' })).toBeVisible();
    expect(errors).toEqual([]);
  });
});
