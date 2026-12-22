'use client';

// The monitors' screensaver: Jay's own photographs and projects, moving slowly, shown on a
// monitor whenever it is not the screen being read. Three different reels so
// the desk does not look like one image copied three times.
//
//   columns  four columns of portraits drifting up and down
//   pan      the projects themselves, one screenshot at a time, on the Projects monitor
//   strip    two film strips sliding in opposite directions
//
// Pure CSS motion (see .reel-* in desk.css), paused under reduced motion.

import { PHOTOS, photoThumb } from '@/lib/photography';
import { PROJECTS } from '@/lib/content';

const portraits = PHOTOS.filter((p) => p.orientation === 'portrait');
const shots = PROJECTS.flatMap((p) => (p.gallery ?? []).filter((g) => g.src.startsWith('/photos/projects/')).map((g) => ({ ...g, name: p.name }))).slice(0, 6); // six: reel-fade's keyframes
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
  return (
    <div className="reel reel--pan" style={{ '--n': shots.length }}>
      {shots.map((g, i) => (
        <figure key={g.src} className="reel-slide" style={{ '--i': i }}>
          <img src={g.src} alt="" draggable="false" decoding="async" loading={i < 2 ? 'eager' : 'lazy'} />
          <figcaption>
            <strong>{g.name}</strong>
            <span>{g.caption}</span>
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
      {kind !== 'pan' && <span className="desk-reel__tag">Photographs by Jay</span>}
    </div>
  );
}
