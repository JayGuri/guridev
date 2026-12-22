'use client';

// Photography, as the wall calendar the photographs really end up on: twelve
// of them, one a month, open at this month with today ringed. The sheet turns
// up over the spiral. Any photograph opens in the lightbox, with all the rest.

import { useCallback, useState, useSyncExternalStore } from 'react';
import Lightbox from '@/components/ui/Lightbox';
import { PHOTOS, photoSrc, photoThumb } from '@/lib/photography';
import { PHOTOGRAPHY } from '@/lib/content';
import './sections.css';
import './calendar.css';

// January to December.
const MONTHS = [
  'p_d73f985b38', 'p_ea62371c48', 'p_f6613be033', 'p_3cbba261a6', 'p_d20f53c7aa', 'p_3cd0060db7',
  'p_9936d38d54', 'p_668ee723e8', 'p_6ad71b24e1', 'p_ad2a6e736b', 'p_4873b0bea8', 'p_9b0b1c59df',
].map((id) => PHOTOS.find((p) => p.id === id) ?? PHOTOS[0]);
const NAMES = Array.from({ length: 12 }, (_, m) => new Date(Date.UTC(2026, m, 1)).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }));
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const mumbaiDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const never = () => () => {};

const exif = ({ exif: e = {} }) => [e.focalLength && `${e.focalLength}mm`, e.aperture && `f/${e.aperture}`, e.shutter, e.iso && `ISO ${e.iso}`].filter(Boolean).join(', ');

function Sheet({ at, today, className, onOpen, onAnimationEnd }) {
  const year = Math.floor(at / 12), m = at % 12, p = MONTHS[m];
  const first = new Date(Date.UTC(year, m, 1)).getUTCDay();
  const count = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
  const ring = today[0] === year && today[1] === m ? today[2] : 0;
  return (
    <div className={`cal-sheet ${className ?? ''}`} onAnimationEnd={onAnimationEnd} inert={!onOpen}>
      <button type="button" className="cal-photo" onClick={onOpen} aria-label={`Open ${p.title}, ${p.place}`}>
        <img
          src={photoThumb(p)}
          srcSet={`${photoThumb(p)} 800w, ${photoSrc(p)} 1600w`}
          sizes="(max-width: 760px) 92vw, 46vw"
          alt=""
          loading="lazy"
          decoding="async"
          style={{ backgroundImage: `url(${p.blurDataURL})` }}
        />
      </button>
      <div className="cal-month">
        <h3 className="cal-name">{NAMES[m]}<span>{year}</span></h3>
        <div className="cal-grid" aria-hidden="true">
          {DAYS.map((d) => <b key={d}>{d}</b>)}
          {Array.from({ length: count }, (_, i) => (
            <span key={i} data-today={i + 1 === ring || undefined} data-sunday={(first + i) % 7 === 0 || undefined} style={i ? undefined : { gridColumnStart: first + 1 }}>{i + 1}</span>
          ))}
        </div>
        <p className="cal-label"><b>{p.title}</b><span>{p.place}</span><span className="readout">{exif(p)}</span></p>
      </div>
    </div>
  );
}

export default function Darkroom() {
  // Known only in the browser; the server draws the empty wall behind it.
  const day = useSyncExternalStore(never, mumbaiDay, () => null);
  const today = day ? [+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8)] : null;
  const now = today && today[0] * 12 + today[1];
  const [turned, setTurned] = useState(0);     // months from this one
  const [leaf, setLeaf] = useState(null);      // the sheet in the air: { at, up }
  const [open, setOpen] = useState(null);      // index into PHOTOS

  const at = now + turned;
  function go(to) {
    if (to === turned) return;
    // Forward, the old sheet lifts away; back, the earlier one comes down over it.
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) setLeaf({ at: to > turned ? at : now + to, up: to > turned, under: to > turned ? now + to : at });
    setTurned(to);
  }
  const close = useCallback(() => setOpen(null), []);
  const next = useCallback(() => setOpen((i) => (i + 1) % PHOTOS.length), []);
  const prev = useCallback(() => setOpen((i) => (i - 1 + PHOTOS.length) % PHOTOS.length), []);
  const openMonth = () => setOpen(PHOTOS.indexOf(MONTHS[at % 12]));

  return (
    <section id="photography" className="section photo">
      <div className="wrap cal-wrap">
        <header className="cal-head">
          <h2 className="h-section">Photography</h2>
          <p className="lede">{PHOTOGRAPHY.line} Here is one more.</p>
        </header>

        <div className="cal">
          <div className="cal-spiral" aria-hidden="true" />
          {today && (
            <>
              <Sheet key={`s${leaf ? leaf.under : at}`} at={leaf ? leaf.under : at} today={today} onOpen={openMonth} />
              {leaf && <Sheet key={`l${leaf.at}${leaf.up}`} at={leaf.at} today={today} className={leaf.up ? 'cal-sheet--up' : 'cal-sheet--down'} onAnimationEnd={() => setLeaf(null)} />}
            </>
          )}
        </div>

        <div className="cal-foot">
          <div className="cal-tabs" role="group" aria-label="Month">
            {NAMES.map((n, m) => {
              const here = today != null && at % 12 === m;
              return (
                <button key={n} type="button" aria-pressed={here} disabled={!today} onClick={() => go(turned + m - (at % 12))}>
                  {n.slice(0, 3)}
                </button>
              );
            })}
          </div>
          <button type="button" className="text-link cal-all" disabled={!today} onClick={openMonth}>See all {PHOTOS.length} photographs</button>
        </div>
      </div>

      {open != null && <Lightbox photos={PHOTOS} index={open} onClose={close} onNext={next} onPrev={prev} />}
    </section>
  );
}
