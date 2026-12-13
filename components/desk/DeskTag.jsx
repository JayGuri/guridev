'use client';

// The card that pins beside a desk object after a click. The camera has already
// slid the object aside, so the card sits in the space that leaves. Content
// comes from DESK in lib/content.js: a kind and a colour, one line, then facts,
// readouts or a list, sometimes something to play with, and at most one action.

import { useEffect, useRef, useState } from 'react';
import { DESK, BUOY_PACKET } from '@/lib/content';
import { scramble } from '@/lib/commands';
import { PHOTOS, photoThumb } from '@/lib/photography';
import { scrollToHash } from '@/lib/scroll';

const rich = (text) => text.split('**').map((t, i) => (i % 2 ? <strong key={i}>{t}</strong> : t));
const still = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── Camera: the exposure triangle on my own photographs ───────────────────────
// The dials are the a6400's kit lens and sensor; the photographs are mine,
// five that each show one dial well. A photo starts as shot, metered at
// f/5.6, 1/125 s and ISO 200. Opening the aperture blurs everything outside
// the subject (`at` and `r`: an ellipse in the 3:2 viewfinder, in per cent;
// `y`: where the photo sits in it), a slow shutter smears the frame, and a
// high ISO brightens it with grain.
const SHOTS = [
  { id: 'p_9289157bcb', y: 45, at: [50, 52], r: [36, 70] }, // Cockatoo, a cage behind it
  { id: 'p_565b96bbc9', y: 40, at: [56, 46], r: [28, 48] }, // Owl eyes, leaves behind it
  { id: 'p_761ee9562a', y: 55, at: [50, 58], r: [44, 52] }, // Connected by water, at 1/4 s
  { id: 'p_e789531cbf', y: 50, at: [50, 55], r: [50, 44] }, // Sixty thousand lights, at ISO 800
  { id: 'p_9b0b1c59df', y: 60, at: [50, 86], r: [32, 40] }, // The canoe's bow, in daylight
].map((s) => ({ ...s, photo: PHOTOS.find((p) => p.id === s.id) })).filter((s) => s.photo);
const APERTURES = [3.5, 4, 5.6, 8, 11, 16, 22];
const SHUTTERS = ['1/4000', '1/1000', '1/250', '1/125', '1/60', '1/15', '1/4'];
const ISOS = [100, 200, 400, 800, 1600, 3200, 6400];
const secs = (s) => { const [a, b] = s.split('/').map(Number); return a / b; };
// What the dial just moved does, in a line.
const SAYS = {
  a: (n) => (n <= 4 ? `f/${n}: wide open. Only the subject stays sharp, and the extra light may want a faster shutter.`
    : n <= 8 ? `f/${n}: the middle of the range. The background softens a little.`
    : `f/${n}: a small opening. Everything is sharp from front to back, and the frame darkens.`),
  t: (s) => (secs(s) <= 1 / 1000 ? `${s} s: fast enough to freeze a wingbeat, but little light gets in.`
    : secs(s) >= 1 / 15 ? `${s} s: open long enough for movement, or a shaky hand, to smear.`
    : `${s} s: quick enough to hold the camera by hand.`),
  iso: (v) => (v <= 200 ? `ISO ${v}: the sensor at its cleanest, so it needs plenty of light.`
    : v <= 800 ? `ISO ${v}: the signal amplified a little. Brighter, with a touch of grain.`
    : `ISO ${v}: amplified hard. Bright enough for a concert, and grainy with it.`),
};
function Exposure() {
  const [n, setN] = useState(0);
  const [a, setA] = useState(2); // f/5.6
  const [t, setT] = useState(3); // 1/125
  const [iso, setIso] = useState(1); // 200
  const [last, setLast] = useState(null);
  const shot = SHOTS[n % SHOTS.length];
  const { photo } = shot;
  // Stops from the metered exposure (f/5.6, 1/125, ISO 200).
  const ev = Math.log2(ISOS[iso] / 200) + Math.log2(secs(SHUTTERS[t]) / (1 / 125)) - 2 * Math.log2(APERTURES[a] / 5.6);
  const bright = Math.min(2.6, Math.max(0.18, 2 ** (ev * 0.55)));
  const shake = secs(SHUTTERS[t]) > 1 / 60 ? Math.log2(secs(SHUTTERS[t]) * 60) * 1.4 : 0;
  const bokeh = Math.max(0, 18 / APERTURES[a] - 0.8);
  const grain = Math.max(0, Math.log2(ISOS[iso] / 200) / 5);
  const verdict = ev > 0.6 ? `+${ev.toFixed(1)} stops: bright` : ev < -0.6 ? `${ev.toFixed(1)} stops: dark` : 'Metered: about right';
  const x = photo.exif || {};
  const asShot = x.aperture ? ` Shot at f/${x.aperture}, ${String(x.shutter).replace(/s$/, ' s')}, ISO ${x.iso}.` : '';
  const says = last === 'a' ? SAYS.a(APERTURES[a]) : last === 't' ? SAYS.t(SHUTTERS[t]) : last === 'iso' ? SAYS.iso(ISOS[iso])
    : 'Turn a dial to see what it does, or try another photo.';
  const src = photoThumb(photo);
  const slider = (id, label, value, set, max, text) => (
    <label className="dt-dial">
      <span>{label}</span>
      <input type="range" min="0" max={max} step="1" value={value} onChange={(e) => { set(Number(e.target.value)); setLast(id); }} />
      <b className="readout">{text}</b>
    </label>
  );
  return (
    <div className="dt-exposure">
      <div className="dt-vf">
        <div className="dt-vf__pic" key={photo.id} style={{ filter: `brightness(${bright.toFixed(3)}) blur(${shake.toFixed(2)}px)` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={photo.title} style={{ objectPosition: `50% ${shot.y}%` }} />
          {/* The lens: what lies outside the subject goes soft as it opens. */}
          <i
            className="dt-vf__bokeh"
            style={{
              '--bokeh': `${bokeh.toFixed(2)}px`,
              '--lens': `radial-gradient(ellipse ${shot.r[0]}% ${shot.r[1]}% at ${shot.at[0]}% ${shot.at[1]}%, transparent 55%, #000 100%)`,
            }}
          />
        </div>
        <i className="dt-vf__grain" style={{ opacity: grain }} />
        <span className="dt-vf__hud readout">f/{APERTURES[a]} · {SHUTTERS[t]} · ISO {ISOS[iso]}</span>
        <span className="dt-vf__ev" data-off={Math.abs(ev) > 0.6 || undefined}>{verdict}</span>
      </div>
      <div className="dt-vf__row">
        <p className="dt-small"><b>{photo.title}</b>, {photo.place}.{asShot}</p>
        <button type="button" className="dt-ghost" onClick={() => setN((k) => k + 1)}>Another photo</button>
      </div>
      <p className="dt-says" aria-live="polite">{says}</p>
      <div className="dt-dials">
        {slider('a', 'Aperture', a, setA, APERTURES.length - 1, `f/${APERTURES[a]}`)}
        {slider('t', 'Shutter', t, setT, SHUTTERS.length - 1, SHUTTERS[t])}
        {slider('iso', 'ISO', iso, setIso, ISOS.length - 1, ISOS[iso])}
      </div>
    </div>
  );
}

// ── Dev board: packets going out, and one you can tamper with ────────────────
const FIELD = BUOY_PACKET.flatMap((x, n) => Array(x.bytes).fill(n));
const hexRow = () => FIELD.map(() => Math.floor(Math.random() * 256));
function Packets() {
  const [rows, setRows] = useState(() => [{ id: 0, bytes: FIELD.map((_, k) => (k * 37) % 256), ok: true }]);
  const [n, setN] = useState(1);
  useEffect(() => {
    if (still()) return undefined;
    const iv = setInterval(() => {
      setN((k) => k + 1);
      setRows((r) => [{ id: Date.now(), bytes: hexRow(), ok: true }, ...r].slice(0, 3));
    }, 2200);
    return () => clearInterval(iv);
  }, []);
  const tamper = () => {
    const bytes = hexRow();
    const k = Math.floor(Math.random() * 63); // header, reading or tag: the tag covers all of it
    setN((x) => x + 1);
    setRows((r) => [{ id: Date.now(), bytes, ok: false, flipped: k }, ...r].slice(0, 3));
  };
  return (
    <div className="dt-packets">
      <ol className="dt-packets__rows" aria-label="Packets, newest first">
        {rows.map((r) => (
          <li key={r.id} data-bad={!r.ok || undefined}>
            <span className="dt-packets__bytes" aria-hidden="true">
              {r.bytes.map((b, k) => <i key={k} data-f={FIELD[k]} data-flip={r.flipped === k || undefined} />)}
            </span>
            <span className="dt-packets__state">{r.ok ? 'Tag checks out' : 'Rejected: one bit flipped'}</span>
          </li>
        ))}
      </ol>
      <div className="dt-packets__foot">
        <span className="readout">#{String(n).padStart(4, '0')}</span>
        <button type="button" className="dt-ghost" onClick={tamper}>Flip a bit</button>
      </div>
      <p className="dt-small">Random bytes in the packet’s shape: header, sealed reading, tag.</p>
    </div>
  );
}

// ── Cubes: a scramble to try, and a stopwatch ────────────────────────────────
function Scramble() {
  const [mix, setMix] = useState(() => scramble());
  const [t0, setT0] = useState(0);
  const [ms, setMs] = useState(null);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!t0) return undefined;
    let raf = 0;
    const tick = () => { setNow(performance.now() - t0); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [t0]);
  const toggle = () => {
    if (t0) { setMs(performance.now() - t0); setT0(0); } else { setMs(null); setNow(0); setT0(performance.now()); }
  };
  const shown = t0 ? now : ms;
  return (
    <div className="dt-scramble">
      <p className="dt-moves" key={mix} aria-label={`Scramble: ${mix}`}>
        {mix.split(' ').map((m, i) => <span key={i} style={{ '--i': i }} aria-hidden="true">{m}</span>)}
      </p>
      <div className="dt-scramble__row">
        <button type="button" className="dt-ghost" onClick={() => { setMix(scramble()); setMs(null); setT0(0); }}>Another scramble</button>
        <button type="button" className="dt-ghost" data-on={t0 ? true : undefined} onClick={toggle}>{t0 ? 'Stop' : 'Time a solve'}</button>
        <span className="dt-timer readout" aria-live="off">{shown == null ? '0.00' : (shown / 1000).toFixed(2)}</span>
      </div>
    </div>
  );
}

const WIDGETS = { exposure: Exposure, packet: Packets, scramble: Scramble };

export default function DeskTag({ id, onClose }) {
  const item = id && DESK[id]?.line ? DESK[id] : null;
  const closeRef = useRef(null);

  // On open: move focus into the card. On close: hand focus back to whatever
  // had it (the keyboard row, for keyboard users).
  useEffect(() => {
    if (!item) return undefined;
    const back = document.activeElement;
    const raf = requestAnimationFrame(() => closeRef.current?.focus({ preventScroll: true }));
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
      if (back?.isConnected && back !== document.body) back.focus?.({ preventScroll: true });
    };
  }, [item, onClose]);

  const a = item?.action;
  const act = () => {
    if (a?.kind === 'scroll') { onClose(); setTimeout(() => scrollToHash(a.href), 60); }
  };
  const Widget = item?.widget ? WIDGETS[item.widget] : null;

  return (
    <aside className="desk-tag" data-open={item ? true : undefined} inert={!item} role="dialog" aria-label={item?.name}>
      {item && (
        <div className="desk-tag__card" key={id} style={{ '--hue': item.hue || 'var(--accent)' }}>
          <header className="desk-tag__head">
            <div>
              {item.kind && <p className="desk-tag__kind"><i aria-hidden="true" />{item.kind}</p>}
              <h3>{item.name}</h3>
            </div>
            <button ref={closeRef} type="button" className="desk-tag__close" onClick={onClose} aria-label="Close, back to the desk">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
            </button>
          </header>
          {item.photo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="desk-tag__photo" src={item.photo.src} alt={item.photo.alt} width={item.photo.w || 1179} height={item.photo.h || 1280} loading="lazy" />
          )}
          <p className="desk-tag__line">{item.line}</p>
          {item.stats && (
            <dl className="desk-tag__stats">
              {item.stats.map(([v, l]) => (
                <div key={l}><dt className="readout">{v}</dt><dd>{l}</dd></div>
              ))}
            </dl>
          )}
          {item.list && (
            <ul className="desk-tag__list">
              {item.list.map(([k, v]) => <li key={v}><b>{k}</b><span>{v}</span></li>)}
            </ul>
          )}
          {item.facts && (
            <ul className="desk-tag__facts">
              {item.facts.map((x) => <li key={x}>{rich(x)}</li>)}
            </ul>
          )}
          {Widget && <Widget />}
          {item.credit && (
            <p className="desk-tag__credit">
              Photo: <a href={item.credit.href} target="_blank" rel="noopener noreferrer">{item.credit.by}</a>,{' '}
              <a href={item.credit.licenseHref} target="_blank" rel="noopener noreferrer">{item.credit.license}</a>
            </p>
          )}
          {a && (a.kind === 'link' ? (
            <a className="desk-tag__act" href={a.href} target="_blank" rel="noopener noreferrer">{a.label}</a>
          ) : (
            <button type="button" className="desk-tag__act" onClick={act}>{a.label}</button>
          ))}
        </div>
      )}
    </aside>
  );
}
