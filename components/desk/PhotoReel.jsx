'use client';

// The monitors' screensaver: Jay's own photographs, moving slowly, shown on a
// monitor whenever it is not the screen being read. Three different reels so
// the desk does not look like one image copied three times.
//
//   columns  four columns of portraits drifting up and down
//   pan      one photo at a time, panning down the frame, with its caption
//   strip    two film strips sliding in opposite directions
//
// Pure CSS motion (see .reel-* in desk.css), paused under reduced motion.

import { PHOTOS, photoThumb } from '@/lib/photography';

const portraits = PHOTOS.filter((p) => p.orientation === 'portrait');
const featured  = PHOTOS.filter((p) => p.featured);
// Every reel takes a different slice, so no photo is on two monitors at once.
const pick = (list, from, n) => Array.from({ length: n }, (_, i) => list[(from + i) % list.length]);

function Img({ p, eager }) {
  return (
    <img
      src={photoThumb(p)}
      alt=""
      draggable="false"
      decoding="async"
      loading={eager ? 'eager' : 'lazy'}
    />
  );
}

function Columns() {
  const set = pick(portraits, 0, 16);
  const cols = [0, 1, 2, 3].map((c) => set.filter((_, i) => i % 4 === c));
  return (
    <div className="reel reel--columns">
      {cols.map((col, c) => (
        <div key={c} className="reel-col" style={{ '--dur': `${48 + c * 9}s`, '--dir': c % 2 ? 'reverse' : 'normal' }}>
          {/* Doubled so the loop has no seam. */}
          {[...col, ...col].map((p, i) => <figure key={i}><Img p={p} eager={i < 2} /></figure>)}
        </div>
      ))}
    </div>
  );
}

function Pan() {
  const set = pick(featured.length >= 6 ? featured : PHOTOS, 0, 6);
  return (
    <div className="reel reel--pan" style={{ '--n': set.length }}>
      {set.map((p, i) => (
        <figure key={p.id} className="reel-slide" style={{ '--i': i }}>
          <Img p={p} eager={i < 2} />
          <figcaption>
            <strong>{p.title}</strong>
            <span>{p.place}</span>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

function Strip() {
  const set = pick(portraits, 18, 14);
  const rows = [set.slice(0, 7), set.slice(7)];
  return (
    <div className="reel reel--strip">
      {rows.map((row, r) => (
        <div key={r} className="reel-row" style={{ '--dur': `${64 + r * 14}s`, '--dir': r ? 'reverse' : 'normal' }}>
          {[...row, ...row].map((p, i) => <figure key={i}><Img p={p} eager={i < 3} /></figure>)}
        </div>
      ))}
    </div>
  );
}

const KINDS = { columns: Columns, pan: Pan, strip: Strip };

// `screen` (from SCREENS) puts a lock-screen card over the reel, so from the
// overview each monitor says what it holds.
export default function PhotoReel({ kind, hidden, screen }) {
  const Reel = KINDS[kind] ?? Columns;
  return (
    <div className="desk-reel" data-hidden={hidden || undefined} aria-hidden="true">
      <Reel />
      {screen && (
        <div className="desk-reel__lock">
          <span>{screen.file}</span>
          <strong>{screen.title}</strong>
          <em>{screen.blurb}</em>
        </div>
      )}
      <span className="desk-reel__tag">Photographs by Jay</span>
    </div>
  );
}
