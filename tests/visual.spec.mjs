import { test, expect } from '@playwright/test';
import { ROUTES, MISSING } from './routes.mjs';

// What each page looks like at a phone, a tablet and a laptop width, compared
// with the last accepted screenshots. Still frames: reduced motion, a fixed
// clock, and the live parts (3D, clocks, GitHub dates) masked.
const WIDTHS = { phone: [390, 844], tablet: [768, 1024], laptop: [1440, 900] };
const LIVE = ['canvas', '.hero-live', '.hs-markers', '.ct-flap', '.desk-intro__time', '.cs-repo', '.desk-screen__content', '.desk__poster', '.desk-mount'];

for (const path of [...ROUTES, MISSING]) {
  for (const [name, [width, height]] of Object.entries(WIDTHS)) {
    test(`${path} at ${name} width`, async ({ page }) => {
      // The home page is many screens tall and starts the 3D desk on the way
      // down; on CI's software renderer that outlasts the default 30 s.
      if (path === '/') test.setTimeout(120_000);
      await page.clock.setFixedTime(new Date('2026-12-07T06:30:00Z'));
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width, height });
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      // Walk the page once so every lazy image loads, then back to the top.
      for (let y = 0; y < (await page.evaluate(() => document.body.scrollHeight)); y += height) {
        await page.evaluate((top) => window.scrollTo(0, top), y);
        await page.waitForTimeout(120);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => document.fonts.ready);
      const slug = path === '/' ? 'home' : path.slice(1).replaceAll('/', '-');
      await expect(page).toHaveScreenshot(`${slug}-${name}.png`, {
        fullPage: true,
        mask: LIVE.map((s) => page.locator(s)),
        timeout: 20_000,
      });
    });
  }
}
