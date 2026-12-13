import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { ROUTES, MISSING } from './routes.mjs';

// axe on every page, against WCAG 2.2 A and AA, in both themes (the theme
// follows the system's colour scheme until the visitor picks one).
for (const scheme of ['dark', 'light']) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme });
    for (const path of [...ROUTES, MISSING]) {
      test(`${path} has no axe violations`, async ({ page }) => {
        // The home page draws its 3D hero on the CPU in headless runs, and axe alone takes ~8 s there.
        if (path === '/') test.slow();
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        // Judge the settled page, not a frame of an entrance: the hero's lower
        // half fades in for a second, and network idle can come before that.
        // Only timed ones that end: loops and scroll-driven ones never finish.
        await page.evaluate(() => Promise.all(document.getAnimations()
          .filter((a) => a.timeline === document.timeline && a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime))
          .map((a) => a.finished.catch(() => {}))));
        expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe(scheme);
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
        const summary = violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
        expect(summary).toEqual([]);
      });
    }
  });
}
