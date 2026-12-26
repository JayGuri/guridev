// Stills of the 3D desk, shown on its stage until the live scene is ready. Renders the real scene in headless Chrome at two
// Mumbai times, so the lamp matches.
//
//   npm run build && npx next start -p 3100     (in another terminal)
//   node scripts/desk-posters.mjs [http://localhost:3100] [pinned | pocket]
//
// Re-run whenever the desk or the room changes.

import { chromium } from '@playwright/test';
import sharp from 'sharp';

const BASE = process.argv[2] ?? 'http://localhost:3100';
const OUT = 'public/photos/desk';
const SHAPES = {
  // Wider than most screens: the stage fits it by height (desk.css).
  pinned: { viewport: { width: 2200, height: 1000 }, scale: 1 },
  // Phones: taller than wide, the first view of the pocket desk.
  pocket: { viewport: { width: 430, height: 860 }, scale: 1.5 },
};
// 14:00 and 22:00 in Mumbai.
const TIMES = { day: '2026-12-07T08:30:00Z', night: '2026-12-07T16:30:00Z' };
const HIDE = '.desk__fade, .desk-intro, .desk-switch, .pocket-card, .desk-wallhint, .desk-keys, .desk__poster, .staggered-menu-wrapper, .staggered-menu-header, .con, .con-open, .skip-link { visibility: hidden !important; }';

const browser = await chromium.launch();
for (const [shape, { viewport, scale }] of Object.entries(SHAPES)) {
  if (process.argv[3] && process.argv[3] !== shape) continue;
  for (const [time, iso] of Object.entries(TIMES)) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: scale });
    // Move the clock to that time but let it run: the scene paces itself by it.
    await page.addInitScript((target) => {
      const Real = Date, shift = target - Real.now();
      class Shifted extends Real {
        constructor(...a) { super(...(a.length ? a : [Real.now() + shift])); }
        static now() { return Real.now() + shift; }
      }
      window.Date = Shifted;
    }, Date.parse(iso));
    await page.goto(BASE);
    await page.addStyleTag({ content: HIDE });
    // The top of the desk: the overview, before the camera moves. Scroll once
    // the page listens: the scroll is the sign of a person that builds the room.
    await page.waitForSelector(`.desk--${shape}`, { state: 'attached' });
    await page.evaluate(() => window.scrollTo(0, document.getElementById('desk').offsetTop + 2));
    await page.waitForSelector('.desk-mount[data-ready]', { timeout: 60_000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2500);
    // A clip, not an element shot: the sticky stage never counts as 'stable'.
    const box = await page.locator('.desk__stage').boundingBox();
    const png = await page.screenshot({ clip: box, animations: 'allow', timeout: 120_000 });
    const file = `${OUT}/poster-${shape}-${time}.webp`;
    const info = await sharp(png).webp({ quality: 68 }).toFile(file);
    console.log(file, `${info.width}x${info.height}`, `${Math.round(info.size / 1024)} KB`);
    await page.close();
  }
}
await browser.close();
