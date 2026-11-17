// Scroll choreography for the desk section. Pure functions, no DOM, no three.
//
// Everything is measured in "units": one unit is one viewport height of
// scrolling. Tune the feel by editing BEATS; the section height, the camera
// path and the item stepping all derive from it.

export const BEATS = {
  intro: 0.25,       // overview hold before the camera moves
  flyIn: 0.4,        // overview to the first monitor
  flyBetween: 0.35,  // monitor to monitor
  flyOut: 0.4,       // last monitor back to the overview
  outro: 0.15,       // overview hold before the section unpins
  perItem: 0.21,     // plateau length per item on a docked monitor
};

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (v) => Math.min(1, Math.max(0, v));

// counts: items per monitor, in monitor order, e.g. [4, 6, 4].
export function buildTimeline(counts, beats = BEATS) {
  const segs = [];
  let at = 0;
  const push = (seg, len) => { segs.push({ ...seg, start: at, end: at + len }); at += len; };

  push({ type: 'hold', screen: -1 }, beats.intro);
  counts.forEach((n, i) => {
    push({ type: 'fly', from: i - 1, to: i }, i === 0 ? beats.flyIn : beats.flyBetween);
    push({ type: 'dock', screen: i, n }, n * beats.perItem);
  });
  push({ type: 'fly', from: counts.length - 1, to: -1 }, beats.flyOut);
  push({ type: 'hold', screen: -1 }, beats.outro);

  return { segs, total: at, counts };
}

// Where to scroll (in units) to land on a monitor's item.
export function unitsFor(tl, screen, item = 0) {
  const seg = tl.segs.find((s) => s.type === 'dock' && s.screen === screen);
  const i = Math.min(seg.n - 1, Math.max(0, item));
  return seg.start + ((i + 0.5) / seg.n) * (seg.end - seg.start);
}

// State at `units` into the timeline.
//   w      weight of each monitor's dock pose (the remainder is the overview)
//   lift   0..1 pull-back bump while flying between two monitors
//   active monitor the visitor is at (-1 in overview)
//   items  selected item per monitor
//   intro  0..1 visibility of the overview heading and scroll cue
export function sample(tl, units) {
  const u = Math.min(tl.total, Math.max(0, units));
  const seg = tl.segs.find((s) => u <= s.end) ?? tl.segs[tl.segs.length - 1];
  const t = clamp01((u - seg.start) / (seg.end - seg.start));
  const w = tl.counts.map(() => 0);
  let lift = 0;
  let active = -1;
  let intro = 0;

  if (seg.type === 'dock') {
    w[seg.screen] = 1;
    active = seg.screen;
  } else if (seg.type === 'fly') {
    const e = ease(t);
    if (seg.from >= 0) w[seg.from] = 1 - e;
    if (seg.to >= 0) w[seg.to] = e;
    if (seg.from >= 0 && seg.to >= 0) lift = Math.sin(Math.PI * t);
    active = e < 0.5 ? seg.from : seg.to;
    if (seg === tl.segs[1]) intro = clamp01(1 - t * 2.2);
  } else if (seg === tl.segs[0]) {
    intro = 1;
  }

  const items = tl.segs
    .filter((s) => s.type === 'dock')
    .map((s) => Math.min(s.n - 1, Math.max(0, Math.floor(((u - s.start) / (s.end - s.start)) * s.n))));

  return { w, lift, active, items, intro };
}
