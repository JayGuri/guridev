// The icons and the home page's share image, from the site's own mark, cube and type.
// With the site running: node scripts/brand.mjs [http://localhost:3100]
import { chromium } from '@playwright/test';
import { writeFile, readFile } from 'node:fs/promises';
import sharp from 'sharp';

const base = process.argv[2] ?? 'http://localhost:3100';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
// Any page with the bar has the mark and the fonts.
await page.goto(`${base}/work`);
await page.evaluate(() => document.fonts.ready);
const inner = await page.locator('.pb-home svg').innerHTML();
const svg = (extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${extra}${inner}</svg>\n`;
await writeFile('app/icon.svg', svg());

// On a yellow tile where the system wants a full square; `room` is the cube's share of it.
const tile = async (file, size, room) => {
  const cube = await sharp(Buffer.from(svg()), { density: 72 * (size / 32) * 2 }).resize(Math.round(size * room)).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: '#F6C744' } }).composite([{ input: cube, gravity: 'centre' }]).png().toFile(file);
};
await tile('app/apple-icon.png', 180, 0.84);
await tile('public/icon-192.png', 192, 0.84);
await tile('public/icon-512.png', 512, 0.84);
await tile('public/icon-maskable-512.png', 512, 0.66);
// An .ico is a small header in front of a PNG.
const png = await sharp(Buffer.from(svg()), { density: 300 }).resize(48).png().toBuffer();
const head = Buffer.alloc(22);
head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4); head.writeUInt8(48, 6); head.writeUInt8(48, 7);
head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12); head.writeUInt32LE(png.length, 14); head.writeUInt32LE(22, 18);
await writeFile('app/favicon.ico', Buffer.concat([head, png]));

// The share image: the last screen of the page, in one frame.
const { PERSON } = await import('../lib/content.js');
const cubeJs = (await readFile('lib/cube.js', 'utf8')).replaceAll('export ', '');
await page.evaluate(({ name, question, cubeJs }) => {
  document.documentElement.style.cssText = 'overflow:hidden;scrollbar-gutter:auto';
  document.body.innerHTML = `<div style="position:fixed;inset:0;z-index:99;background:#F6C744;color:#16130A;font-family:var(--font-display);font-weight:800">
    <div style="position:absolute;left:56px;top:62px;font-size:290px;line-height:.8;font-stretch:78%;letter-spacing:-.015em">${name.replace(' ', '<br>')}</div>
    <div style="position:absolute;left:60px;bottom:44px;font-size:46px;line-height:1;font-stretch:86%">${question}</div>
    <canvas width="1160" height="1160" style="position:absolute;right:8px;top:14px;width:580px;height:580px"></canvas></div>`;
  new Function('ctx', `${cubeJs}; paint(ctx, 1160, solved(), null, 0, -0.62, 0.5);`)(document.querySelector('canvas').getContext('2d'));
}, { name: PERSON.name, question: PERSON.question, cubeJs });
await page.screenshot({ path: 'app/opengraph-image.png' });
await browser.close();
console.log('icons and share image written');
