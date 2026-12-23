// Self-check for Mumbai time: node lib/mumbai.check.mjs
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mumbaiHour, daylight, mumbaiClock, heroSky, SKY_SCRIPT } from './mumbai.js';

const at = (iso) => Date.parse(iso);
assert.equal(mumbaiHour(at('2026-12-06T00:00:00Z')), 5.5);          // 05:30 IST
assert.equal(mumbaiClock(at('2026-12-06T16:10:00Z')), '21:40');     // crosses midnight correctly below
assert.equal(mumbaiClock(at('2026-12-06T19:00:00Z')), '00:30');
assert.equal(daylight(3), 0);
assert.equal(daylight(13), 1);
assert.equal(daylight(22), 0);
assert.ok(daylight(6.5) > 0 && daylight(6.5) < 1);
assert.ok(daylight(18.75) > 0 && daylight(18.75) < 1);
// The hero's opening picture, through a December and a June day (IST), and a file for each.
const sky = (day, t) => heroSky(at(`${day}T${t}:00+05:30`));
const DEC = { '02:00': 'night', '06:50': 'dawn', '08:15': 'morning', '12:30': 'day', '16:35': 'afternoon', '17:30': 'golden', '18:00': 'sunset', '18:25': 'dusk', '21:00': 'night' };
for (const [t, want] of Object.entries(DEC)) {
  assert.equal(sky('2026-12-10', t), want, t);
  for (const shape of ['wide', 'tall']) assert.ok(existsSync(new URL(`../public/photos/hero/${want}-${shape}.webp`, import.meta.url)));
}
assert.equal(sky('2026-06-21', '19:00'), 'golden');  // the sun sets an hour later
new Function(SKY_SCRIPT);                             // it is also a script: it must parse
console.log('mumbai ok');
