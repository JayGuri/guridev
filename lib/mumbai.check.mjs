// Self-check for Mumbai time: node lib/mumbai.check.mjs
import assert from 'node:assert/strict';
import { mumbaiHour, daylight, mumbaiClock, DAY } from './mumbai.js';

const at = (iso) => Date.parse(iso);
assert.equal(mumbaiHour(at('2026-12-06T00:00:00Z')), 5.5);          // 05:30 IST
assert.equal(mumbaiClock(at('2026-12-06T16:10:00Z')), '21:40');     // crosses midnight correctly below
assert.equal(mumbaiClock(at('2026-12-06T19:00:00Z')), '00:30');
assert.equal(daylight(3), 0);
assert.equal(daylight(13), 1);
assert.equal(daylight(22), 0);
assert.ok(daylight(6.5) > 0 && daylight(6.5) < 1);
assert.ok(daylight(18.75) > 0 && daylight(18.75) < 1);
// The head script's day (DAY) is the scene's: daylight over one half.
for (let h = 0; h < 24; h += 0.01) assert.equal(daylight(h) > 0.5, h > DAY[0] && h < DAY[1], `at ${h}`);
console.log('mumbai ok');
