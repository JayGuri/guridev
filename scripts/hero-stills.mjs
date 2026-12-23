// The pictures the hero opens on: the real 3D scene (components/hero) rendered
// for eight heights of the sun, wide and tall, so the page has its view at
// first paint while the live scene loads behind it. The near tower's cables are
// left out and their positions saved: the page strings them itself (HeroStill.jsx).
//
//   npm run build && npx next start -p 3100     (in another terminal)
//   node scripts/hero-stills.mjs [http://localhost:3100]
//
// Needs a real GPU. Re-run whenever the Mumbai scene or its home view changes.

import { writeFileSync, mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const BASE = process.argv[2] ?? 'http://localhost:3100';
const OUT = 'public/photos/hero';
mkdirSync(OUT, { recursive: true });
// The wide lens is fixed by width above an aspect of 1.474 and by height below
// it (homeView in engine.js), so one picture at 1.474 covers every wide screen exactly.
const SHAPES = {
  wide: { viewport: { width: 1920, height: 1303 }, scale: 1, q: 76 },
  tall: { viewport: { width: 430, height: 900 }, scale: 2, q: 70 },
};
// An early December day in Mumbai; the names are HERO_SKIES in lib/mumbai.js.
const SKIES = { night: '22:30', dawn: '06:55', morning: '08:15', day: '12:30', afternoon: '16:35', golden: '17:30', sunset: '17:57', dusk: '18:20' };

const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const cables = {};
await Promise.all(Object.entries(SHAPES).map(async ([shape, { viewport, scale, q }]) => {
  const page = await browser.newPage({ viewport, deviceScaleFactor: scale });
  for (const [sky, at] of Object.entries(SKIES)) {
    await page.goto(`${BASE}/?still=1&tier=high&weather=clear&date=2026-12-10&at=${at}`);
    await page.addStyleTag({ content: '::-webkit-scrollbar{display:none} html{scrollbar-width:none} .hs-canvas{opacity:1!important;transition:none!important} .hs::after,.hs-still,.hs-markers,.hero-inner,.staggered-menu-wrapper,.skip-link{display:none!important} body *{animation:none!important}' });
    await page.waitForFunction(() => window.__heroCables, null, { timeout: 60_000 });
    await page.waitForTimeout(600);
    cables[shape] ??= await page.evaluate(() => window.__heroCables);
    const png = await page.locator('.hs').screenshot({ animations: 'allow' });
    const file = `${OUT}/${sky}-${shape}.webp`;
    const info = await sharp(png).webp({ quality: q, effort: 6 }).toFile(file);
    console.log(file, `${info.width}x${info.height}`, `${Math.round(info.size / 1024)} KB`);
  }
}));
await browser.close();
// In thousandths of the picture; the ends run on to the edge and past it.
const round = (c) => c.map((v, i) => (i ? Math.round(v * 10000) / 10 : v));
writeFileSync('lib/hero-cables.json', JSON.stringify({ wide: cables.wide.map(round), tall: cables.tall.map(round) }));
