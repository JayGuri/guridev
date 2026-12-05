// Self-check for the scroll choreography: node components/desk/choreography.check.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Load the module from source so this runs without a bundler or "type": "module".
const src = readFileSync(new URL('./choreography.js', import.meta.url), 'utf8');
const { buildTimeline, sample, unitsFor } = await import(
  `data:text/javascript;base64,${Buffer.from(src).toString('base64')}`
);

const tl = buildTimeline([4, 6, 4]);
assert.ok(tl.total > 4 && tl.total < 5.5, `scroll length ${tl.total} is out of range`);

// Starts and ends on the overview.
for (const u of [0, tl.total]) {
  const s = sample(tl, u);
  assert.equal(s.active, -1);
  assert.deepEqual(s.w, [0, 0, 0]);
}
assert.equal(sample(tl, 0).intro, 1);
assert.equal(sample(tl, tl.total).intro, 0);

// Jump targets land on exactly the item asked for, fully docked.
tl.counts.forEach((n, screen) => {
  for (let i = 0; i < n; i++) {
    const s = sample(tl, unitsFor(tl, screen, i));
    assert.equal(s.active, screen);
    assert.equal(s.items[screen], i);
    assert.equal(s.w[screen], 1);
  }
});

// Weights never exceed 1 in total, and scrolling only ever moves items forward.
let prev = [0, 0, 0];
for (let u = 0; u <= tl.total; u += 0.005) {
  const s = sample(tl, u);
  assert.ok(s.w.reduce((a, b) => a + b, 0) <= 1 + 1e-9);
  s.items.forEach((it, k) => assert.ok(it >= prev[k]));
  prev = s.items;
}
assert.deepEqual(prev, [3, 5, 3]);

console.log(`choreography ok (${tl.total.toFixed(2)} viewport heights of scroll)`);
