// Baked once for the 3D desk, so no visitor's machine works them out again:
//
//   public/photos/desk/sign*.webp   the neon sign, cut out of its photograph
//                                   (its picture, its glow and its tubes)
//   public/models/room-env.bin      the room's soft reflections: three's
//                                   RoomEnvironment through PMREM, half floats, gzipped
//
//   node scripts/desk-bake.mjs
//
// Re-run after changing the photograph, or on a new version of three (the
// layout of the reflections is three's own). The runtime side is in
// components/effects/RoomScene.jsx.

import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const SIGN = 'public/785d1f69766098745a997a84fd58212f.jpg';
const ENV_SIZE = 128; // cube face, px: the models are small and mostly matt

function drawMURedDevilToCanvas(ctx, targetCanvas, image, glowCtx, tubeCtx) {
  const fullW = image.width;
  const fullH = image.height;
  const sample = document.createElement('canvas');
  sample.width = fullW;
  sample.height = fullH;
  // Read back on the CPU: a GPU canvas stalls the page on getImageData.
  const sampleCtx = sample.getContext('2d', { willReadFrequently: true });
  sampleCtx.drawImage(image, 0, 0, fullW, fullH);

  const src = sampleCtx.getImageData(0, 0, fullW, fullH);
  const px = src.data;
  const mask = new Uint8Array(fullW * fullH);
  for (let y = 0; y < fullH; y++) {
    for (let x = 0; x < fullW; x++) {
      const i = (y * fullW + x) * 4;
      const r = px[i];
      const g = px[i + 1];
      const b = px[i + 2];
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const spread = maxC - minC;
      const sat = maxC === 0 ? 0 : spread / maxC;
      const isRed = r > 58 && r > g * 1.28 && r > b * 1.28 && sat > 0.24;
      const isWhite = maxC > 170 && sat < 0.14;
      mask[y * fullW + x] = isRed || isWhite ? 1 : 0;
    }
  }

  const visited = new Uint8Array(fullW * fullH);
  const qx = new Int32Array(fullW * fullH);
  const qy = new Int32Array(fullW * fullH);
  let bestScore = 0;
  let minX = 0;
  let minY = 0;
  let maxX = fullW;
  let maxY = fullH;

  for (let y = 0; y < fullH; y++) {
    for (let x = 0; x < fullW; x++) {
      const start = y * fullW + x;
      if (!mask[start] || visited[start]) continue;

      let head = 0;
      let tail = 0;
      qx[tail] = x;
      qy[tail] = y;
      tail += 1;
      visited[start] = 1;

      let count = 0;
      let sumMax = 0;
      let cMinX = x;
      let cMinY = y;
      let cMaxX = x;
      let cMaxY = y;

      while (head < tail) {
        const cx = qx[head];
        const cy = qy[head];
        head += 1;
        const ci = cy * fullW + cx;
        const pi = ci * 4;

        count += 1;
        sumMax += Math.max(px[pi], px[pi + 1], px[pi + 2]);
        if (cx < cMinX) cMinX = cx;
        if (cy < cMinY) cMinY = cy;
        if (cx > cMaxX) cMaxX = cx;
        if (cy > cMaxY) cMaxY = cy;

        const neighbors = [
          [cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1],
        ];
        for (let n = 0; n < neighbors.length; n++) {
          const nx = neighbors[n][0];
          const ny = neighbors[n][1];
          if (nx < 0 || ny < 0 || nx >= fullW || ny >= fullH) continue;
          const ni = ny * fullW + nx;
          if (!mask[ni] || visited[ni]) continue;
          visited[ni] = 1;
          qx[tail] = nx;
          qy[tail] = ny;
          tail += 1;
        }
      }

      const avgMax = sumMax / Math.max(1, count);
      const score = count * Math.pow(avgMax / 255, 1.8);
      if (score > bestScore) {
        bestScore = score;
        minX = cMinX;
        minY = cMinY;
        maxX = cMaxX;
        maxY = cMaxY;
      }
    }
  }

  if (bestScore <= 0) {
    minX = 0;
    minY = 0;
    maxX = fullW;
    maxY = fullH;
  }

  const padX = 34;
  const padY = 28;
  minX = Math.max(0, minX - padX);
  minY = Math.max(0, minY - padY);
  maxX = Math.min(fullW, maxX + padX);
  maxY = Math.min(fullH, maxY + padY);

  const cropW = maxX - minX;
  const cropH = maxY - minY;
  ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
  ctx.drawImage(image, minX, minY, cropW, cropH, 0, 0, targetCanvas.width, targetCanvas.height);

  const keyed = ctx.getImageData(0, 0, targetCanvas.width, targetCanvas.height);
  const keyedData = keyed.data;
  for (let i = 0; i < keyedData.length; i += 4) {
    const r = keyedData[i];
    const g = keyedData[i + 1];
    const b = keyedData[i + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const spread = maxC - minC;
    const sat = maxC === 0 ? 0 : spread / maxC;
    const redLike = r > 58 && r > g * 1.24 && r > b * 1.24 && sat > 0.22;
    const whiteLike = maxC > 172 && sat < 0.15;
    const redEdge = r > 44 && r > g * 1.12 && r > b * 1.12;
    const softWhite = maxC > 126 && sat < 0.20;

    let alpha;
    if (redLike || whiteLike) {
      alpha = 1;
    } else if (redEdge || softWhite) {
      const aBase = Math.max(0, Math.min(1, (maxC - 36) / 84));
      alpha = Math.pow(aBase, 1.35) * 0.9;
    } else {
      alpha = 0;
    }

    if (whiteLike) {
      keyedData[i] = Math.min(255, r * 1.08 + 14);
      keyedData[i + 1] = Math.min(255, g * 1.08 + 14);
      keyedData[i + 2] = Math.min(255, b * 1.08 + 14);
    } else {
      keyedData[i] = Math.min(255, r * 1.20 + 18);
      keyedData[i + 1] = Math.max(0, g * 0.64);
      keyedData[i + 2] = Math.max(0, b * 0.64);
    }

    keyedData[i + 3] = Math.round(alpha * 255);
  }

  ctx.putImageData(keyed, 0, 0);

  if (glowCtx) {
    const gw = targetCanvas.width;
    const gh = targetCanvas.height;
    glowCtx.clearRect(0, 0, gw, gh);
    glowCtx.save();
    glowCtx.filter = 'blur(20px)';
    glowCtx.globalAlpha = 0.85;
    glowCtx.drawImage(targetCanvas, 0, 0);
    glowCtx.restore();

    glowCtx.globalCompositeOperation = 'source-in';
    const glowGrad = glowCtx.createLinearGradient(0, 0, 0, gh);
    glowGrad.addColorStop(0, 'rgba(255,95,95,1)');
    glowGrad.addColorStop(0.45, 'rgba(255,45,45,1)');
    glowGrad.addColorStop(1, 'rgba(205,10,10,1)');
    glowCtx.fillStyle = glowGrad;
    glowCtx.fillRect(0, 0, gw, gh);
    glowCtx.globalCompositeOperation = 'source-over';

    glowCtx.save();
    glowCtx.filter = 'blur(6px)';
    glowCtx.globalAlpha = 0.45;
    glowCtx.drawImage(targetCanvas, 0, 0);
    glowCtx.restore();
  }

  if (tubeCtx) {
    const tw = targetCanvas.width;
    const th = targetCanvas.height;
    tubeCtx.clearRect(0, 0, tw, th);

    tubeCtx.save();
    tubeCtx.filter = 'blur(1.5px)';
    tubeCtx.globalAlpha = 0.95;
    tubeCtx.drawImage(targetCanvas, 0, 0);
    tubeCtx.restore();

    tubeCtx.globalCompositeOperation = 'source-in';
    const tubeGrad = tubeCtx.createLinearGradient(0, 0, 0, th);
    tubeGrad.addColorStop(0, 'rgba(255,250,250,0.92)');
    tubeGrad.addColorStop(0.42, 'rgba(255,185,185,0.86)');
    tubeGrad.addColorStop(1, 'rgba(255,120,120,0.74)');
    tubeCtx.fillStyle = tubeGrad;
    tubeCtx.fillRect(0, 0, tw, th);
    tubeCtx.globalCompositeOperation = 'source-over';

    tubeCtx.save();
    tubeCtx.filter = 'blur(3px)';
    tubeCtx.globalAlpha = 0.48;
    tubeCtx.drawImage(targetCanvas, 0, 0);
    tubeCtx.restore();
  }
}

const browser = await chromium.launch();
const page = await browser.newPage();
await page.route('http://bake.local/**', (route) => {
  const path = new URL(route.request().url()).pathname;
  if (path === '/') return route.fulfill({ contentType: 'text/html', body: '<script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script>' });
  const file = path === '/sign.jpg' ? SIGN : `node_modules${path}`;
  return route.fulfill({ contentType: path.endsWith('.js') ? 'text/javascript' : 'image/jpeg', body: readFileSync(file) });
});
await page.goto('http://bake.local/');

const sign = await page.evaluate(async (source) => {
  const draw = new Function(`${source}; return drawMURedDevilToCanvas;`)();
  const img = new Image(); img.src = '/sign.jpg'; await img.decode();
  const make = () => Object.assign(document.createElement('canvas'), { width: 900, height: 1280 });
  const [pic, glow, tube] = [make(), make(), make()];
  draw(pic.getContext('2d', { willReadFrequently: true }), pic, img, glow.getContext('2d'), tube.getContext('2d'));
  return [pic, glow, tube].map((c) => c.toDataURL('image/png').split(',')[1]);
}, drawMURedDevilToCanvas.toString());
for (const [i, name] of ['sign', 'sign-glow', 'sign-tube'].entries()) {
  const out = `public/photos/desk/${name}.webp`;
  // The glow is a 20 px blur: a quarter of the size holds all of it.
  const { size } = await sharp(Buffer.from(sign[i], 'base64')).resize(name === 'sign-glow' ? 225 : 900).webp({ quality: 80, alphaQuality: 90, effort: 6 }).toFile(out);
  console.log(out, `${Math.round(size / 1024)} KB`);
}

const env = await page.evaluate(async (size) => {
  const THREE = await import('/three/build/three.module.js');
  const { RoomEnvironment } = await import('/three/examples/jsm/environments/RoomEnvironment.js');
  const renderer = new THREE.WebGLRenderer();
  const rt = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04, 0.1, 100, { size });
  const px = new Uint16Array(rt.width * rt.height * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, rt.width, rt.height, px);
  return { width: rt.width, height: rt.height, px: Array.from(px) };
}, ENV_SIZE);
// Red, green and blue one after another, four mantissa bits lighter (under 1% each): a third of the size.
const n = env.px.length / 4, planes = new Uint16Array(n * 3);
for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) planes[c * n + i] = env.px[i * 4 + c] & 0xfff0;
const bin = gzipSync(Buffer.from(planes.buffer), { level: 9 });
writeFileSync('public/models/room-env.bin', bin);
console.log('public/models/room-env.bin', `${env.width}x${env.height}`, `${Math.round(bin.length / 1024)} KB`);
await browser.close();
