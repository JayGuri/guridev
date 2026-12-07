// Tiny blurred stand-ins for the write-up photographs (next/image's
// placeholder="blur"), written to lib/blur.json. Run after adding or changing
// a gallery photo: npm run blur. A photo missing from the file just loads
// without a stand-in.
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { PROJECTS } from '../lib/content.js';

const out = {};
for (const src of PROJECTS.flatMap((p) => (p.gallery ?? []).map((g) => g.src))) {
  const buf = await sharp(`public${src}`).resize(20).webp({ quality: 50 }).toBuffer();
  out[src] = `data:image/webp;base64,${buf.toString('base64')}`;
}
writeFileSync('lib/blur.json', `${JSON.stringify(out, null, 2)}\n`);
console.log(`${Object.keys(out).length} placeholders, ${JSON.stringify(out).length} bytes`);
