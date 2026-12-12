'use client';

// The card that pins beside a desk object after a click. The camera has already
// slid the object aside, so the card sits in the space that leaves. Content
// comes from DESK in lib/content.js: a kind and a colour, one line, then facts,
// readouts or a list, sometimes something to play with, and at most one action.

import { useEffect, useRef, useState } from 'react';
import { DESK, BUOY_PACKET } from '@/lib/content';
import { scramble } from '@/lib/commands';
import { scrollToHash } from '@/lib/scroll';

const rich = (text) => text.split('**').map((t, i) => (i % 2 ? <strong key={i}>{t}</strong> : t));
const still = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── Camera: the exposure triangle on a real photograph ────────────────────────
const APERTURES = [3.5, 4, 5.6, 8, 11, 16, 22];
const SHUTTERS = ['1/4000', '1/1000', '1/250', '1/125', '1/60', '1/15', '1/4'];
const ISOS = [100, 200, 400, 800, 1600, 3200, 6400];
const secs = (s) => { const [a, b] = s.split('/').map(Number); return a / b; };
function Exposure() {
  const [a, setA] = useState(2); // f/5.6
  const [t, setT] = useState(3); // 1/125
  const [iso, setIso] = useState(1); // 200
  const [f, setF] = useState(35);
  // Stops from the metered exposure (f/5.6, 1/125, ISO 200).
  const ev = Math.log2(ISOS[iso] / 200) + Math.log2(secs(SHUTTERS[t]) / (1 / 125)) - 2 * Math.log2(APERTURES[a] / 5.6);
  const bright = Math.min(2.6, Math.max(0.18, 2 ** (ev * 0.55)));
  const blur = secs(SHUTTERS[t]) > 1 / 60 ? Math.log2(secs(SHUTTERS[t]) * 60) * 1.4 : 0;
  const grain = Math.max(0, Math.log2(ISOS[iso] / 200) / 5);
  const zoom = 1 + ((f - 18) / 117) * 1.7;
  const verdict = ev > 0.6 ? `+${ev.toFixed(1)} stops: bright` : ev < -0.6 ? `${ev.toFixed(1)} stops: dark` : 'Metered: about right';
  const slider = (label, value, set, max, text) => (
    <label className="dt-dial">
      <span>{label}</span>
      <input type="range" min="0" max={max} step="1" value={value} onChange={(e) => set(Number(e.target.value))} />
      <b className="readout">{text}</b>
    </label>
  );
  return (
    <div className="dt-exposure">
      <div className="dt-vf">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/photos/p_9b0b1c59df.webp" alt="" style={{ transform: `scale(${zoom.toFixed(3)})`, filter: `brightness(${bright.toFixed(3)}) blur(${blur.toFixed(2)}px)` }} />
        <i className="dt-vf__grain" style={{ opacity: grain }} />
        <span className="dt-vf__hud readout">f/{APERTURES[a]} · {SHUTTERS[t]} · ISO {ISOS[iso]} · {f} mm</span>
        <span className="dt-vf__ev" data-off={Math.abs(ev) > 0.6 || undefined}>{verdict}</span>
      </div>
      <div className="dt-dials">
        {slider('Aperture', a, setA, APERTURES.length - 1, `f/${APERTURES[a]}`)}
        {slider('Shutter', t, setT, SHUTTERS.length - 1, SHUTTERS[t])}
        {slider('ISO', iso, setIso, ISOS.length - 1, ISOS[iso])}
        <label className="dt-dial">
          <span>Zoom</span>
          <input type="range" min="18" max="135" step="1" value={f} onChange={(e) => setF(Number(e.target.value))} />
          <b className="readout">{f} mm</b>
        </label>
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
    const k = 12 + Math.floor(Math.random() * 35);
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
      <p className="dt-small">Random bytes in the packet’s shape: nonce, sealed readings, tag.</p>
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
