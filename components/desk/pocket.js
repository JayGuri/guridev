// The desk on a phone: where a monitor sits on the screen when you are at it, and
// the picture each monitor shows. On a phone the monitors are drawn into the 3D scene
// as pictures: three live pages, as on a laptop, are what ran phones out of memory.

import { SCREENS, SCREEN_ORDER, EXPERIENCE, PROJECTS, ABOUT } from '@/lib/content';

export const FACE = { w: 960, h: 540 };
const HEAD = 66;        // the site's header, kept clear
const SHAPE = 1.5 / 2.58; // a monitor with its bezel, height to width

// Where the monitor sits, in px: across the top of an upright screen, on the left of a wide one.
export function pocketRect(W, H) {
  if (W < H) {
    const w = Math.min(W * 0.98, (H * 0.4) / SHAPE);
    return { x: (W - w) / 2, y: HEAD, w, h: w * SHAPE };
  }
  const w = Math.min(W * 0.52, (H - HEAD - 28) / SHAPE), h = w * SHAPE;
  return { x: W * 0.02, y: HEAD + (H - HEAD - h) / 2, w, h };
}

// What the card under a monitor says about each thing on it.
const ITEMS = {
  experience: EXPERIENCE.map((e) => ({
    id: e.id, hue: e.hue, name: e.org, short: e.org, meta: [e.role, e.period], line: e.summary, stats: e.stats, img: e.gallery?.[0].src,
  })),
  projects: PROJECTS.map((p) => ({
    id: p.id, hue: p.hue, name: p.name, short: p.short ?? p.name, meta: [p.kind, p.period], line: p.tagline, stats: p.stats, img: p.gallery?.[0].src,
  })),
  about: ABOUT.map((a) => ({
    id: a.id, hue: '#5CC8C4', name: a.title, short: a.title, meta: [], line: a.heading, stats: [],
    ...(a.id === 'profile' && { img: '/photos/me/portrait-djsce.jpg', at: 0.45 }), // `at`: how far down the picture is cropped
    rows: a.groups?.map((g) => [g.name, g.items.slice(0, 4).join(', ')]) ?? a.awards?.map((x) => [x.place, x.event]),
  })),
};
export const pocketItem = (screen, n) => ITEMS[SCREEN_ORDER[screen]][n];

// Draws monitor `screen` showing item `n`, or its lock screen when n is -1.
export function faceImage(screen, n) {
  return n < 0 ? ITEMS[SCREEN_ORDER[screen]].find((x) => x.img)?.img : pocketItem(screen, n).img;
}
export function drawFace(c, screen, n, img, { sans, mono }) {
  const { w, h } = FACE;
  const s = SCREENS[SCREEN_ORDER[screen]];
  const it = pocketItem(screen, Math.max(0, n));
  const bar = n < 0 ? 0 : 44;
  c.fillStyle = '#0B1114'; c.fillRect(0, 0, w, h);
  if (img) {
    const k = Math.max(w / img.naturalWidth, (h - bar) / img.naturalHeight);
    const iw = img.naturalWidth * k, ih = img.naturalHeight * k;
    c.save(); c.beginPath(); c.rect(0, bar, w, h - bar); c.clip();
    c.drawImage(img, (w - iw) / 2, bar + (h - bar - ih) * (it.at ?? 0.04), iw, ih); // near the top: heads and headlines
    c.restore();
  }
  c.textBaseline = 'alphabetic';
  const fit = (text, y, px, weight) => {
    do c.font = `${weight} ${px}px ${sans}`; while (c.measureText(text).width > w - 96 && (px -= 2) > 20);
    c.fillText(text, 48, y);
  };
  if (n < 0) { // the lock screen: what this monitor holds, read from across the room
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(8,12,15,0.62)'); g.addColorStop(0.62, 'rgba(8,12,15,0.94)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#5CC8C4'; c.font = `500 40px ${mono}`; c.fillText(s.file, 48, h - 190);
    c.fillStyle = '#ECF1F3'; fit(s.title, h - 62, 150, 800);
    return;
  }
  if (!img) { // nothing photographed: its name, and its numbers or its list
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#0B1114'); g.addColorStop(1, `${it.hue}3a`);
    c.fillStyle = g; c.fillRect(0, bar, w, h - bar);
    c.fillStyle = it.hue; fit(it.short, 156, 84, 800);
    const rows = it.rows ?? it.stats.map((x) => [x.value, x.label]);
    rows.slice(0, 4).forEach(([a, b], i) => {
      const y = 236 + i * 74;
      c.fillStyle = '#ECF1F3'; c.font = `700 34px ${sans}`; c.fillText(a, 48, y);
      const x = 48 + Math.max(230, c.measureText(a).width + 28);
      c.fillStyle = 'rgba(236,241,243,0.72)'; c.font = `500 28px ${sans}`;
      let t = b;
      while (t.length > 4 && c.measureText(t === b ? t : `${t}…`).width > w - x - 40) t = t.slice(0, -1);
      c.fillText(t === b ? t : `${t.trimEnd()}…`, x, y);
    });
  }
  c.fillStyle = '#161F25'; c.fillRect(0, 0, w, bar); // the window's title bar
  ['#FF5F57', '#FEBC2E', '#28C840'].forEach((f, i) => { c.fillStyle = f; c.beginPath(); c.arc(30 + i * 28, bar / 2, 8, 0, 7); c.fill(); });
  c.fillStyle = 'rgba(236,241,243,0.8)'; c.font = `500 23px ${mono}`; c.fillText(s.file, 124, 30);
}
