'use client';

import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SCREENS, SCREEN_ORDER } from '@/lib/content';
import { DeskContext } from '@/components/desk/deskContext';
import './screens.css';
import './screens-live.css';
import './screens-color.css';
import TechIcon from './TechIcon';

export const clamp = (i, n) => Math.min(Math.max(Number.isFinite(i) ? Math.trunc(i) : 0, 0), n - 1);

// The OS-level window every screen shares: a macOS-style title bar, then the app.
// On a monitor the traffic lights work (close and minimise go back to the desk,
// zoom moves to the next monitor) and the three monitors show up as window tabs.
const LIGHTS = [
  { k: 'close', label: 'Close, back to the desk', glyph: '×' },
  { k: 'min', label: 'Minimise, back to the desk', glyph: '−' },
  { k: 'zoom', label: 'Next monitor', glyph: '+' },
];

// The line each monitor types as it wakes.
const BOOT = { experience: 'tail experience.log', projects: 'ls projects/', about: 'cat about.md' };

export function Frame({ id, variant, children }) {
  const s = SCREENS[id];
  const desk = useContext(DeskContext);
  const live = desk && variant !== 'flow';
  const act = (k) => (k === 'zoom' ? desk.jump((desk.index + 1) % SCREEN_ORDER.length) : desk.exit());

  return (
    <section
      className={`scr scr--${variant === 'flow' ? 'flow' : 'monitor'} scr--${id}`}
      aria-label={s.title}
    >
      <header className="scr-bar">
        <span className="scr-lights">
          {LIGHTS.map((l) => (live ? (
            <button key={l.k} type="button" className={`scr-light scr-light--${l.k}`} aria-label={l.label} title={l.label} onClick={() => act(l.k)}>
              <b aria-hidden="true">{l.glyph}</b>
            </button>
          ) : (
            <i key={l.k} className={`scr-light scr-light--${l.k}`} aria-hidden="true" />
          )))}
        </span>
        {live ? (
          <nav className="scr-wintabs" aria-label="Monitors">
            {SCREEN_ORDER.map((sid, i) => (
              <button
                key={sid}
                type="button"
                className="scr-wintab"
                aria-current={sid === id ? 'page' : undefined}
                onClick={() => sid !== id && desk.jump(i)}
              >
                {SCREENS[sid].file}
              </button>
            ))}
          </nav>
        ) : (
          <span className="scr-bar__file">{s.file}</span>
        )}
        <span className="scr-bar__blurb">{s.blurb}</span>
      </header>
      <div className="scr-body">{children}</div>
      {variant !== 'flow' && (
        // Plays once each time the monitor wakes (see .desk-screen__content[data-awake]).
        <p className="scr-boot" aria-hidden="true" style={{ '--len': BOOT[id].length + 2 }}>
          <span>$ {BOOT[id]}</span>
        </p>
      )}
    </section>
  );
}

// Controlled tablist. Arrow keys, Home and End move the selection and the focus.
export function Rail({ uid, label, items, active, onSelect, vertical, className = '', style, render }) {
  const ref = useRef(null);

  // In flow the rail is a horizontal scroller: keep the active chip in view
  // without scrolling the page (so no scrollIntoView).
  useEffect(() => {
    const rail = ref.current;
    const tab = rail?.querySelectorAll('[role="tab"]')[active];
    if (!tab || rail.scrollWidth <= rail.clientWidth) return;
    rail.scrollLeft = tab.offsetLeft - (rail.clientWidth - tab.offsetWidth) / 2;
  }, [active]);

  const onKeyDown = (e) => {
    const n = items.length;
    const to = {
      ArrowDown: active + 1, ArrowRight: active + 1,
      ArrowUp: active - 1, ArrowLeft: active - 1,
      Home: 0, End: n - 1,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = (to + n) % n;
    onSelect?.(next);
    ref.current.querySelectorAll('[role="tab"]')[next]?.focus();
  };

  return (
    <div
      ref={ref}
      role="tablist"
      aria-label={label}
      aria-orientation={vertical ? 'vertical' : 'horizontal'}
      className={`scr-rail ${className}`}
      style={{ ...style, '--i': active, '--n': items.length }}
      onKeyDown={onKeyDown}
    >
      <span className="scr-rail__marker" aria-hidden="true" />
      {items.map((it, i) => (
        <button
          key={it.id}
          type="button"
          role="tab"
          id={`${uid}t${i}`}
          aria-selected={i === active}
          aria-controls={`${uid}p`}
          tabIndex={i === active ? 0 : -1}
          className="scr-tab"
          onClick={() => onSelect?.(i)}
        >
          {render(it)}
        </button>
      ))}
    </div>
  );
}

// Keyed by the caller so each selection remounts and replays the short enter transition.
export function Panel({ uid, active, className = '', style, children }) {
  return (
    <div role="tabpanel" id={`${uid}p`} aria-labelledby={`${uid}t${active}`} className={`scr-panel ${className}`} style={style}>
      {children}
    </div>
  );
}

// Numbers in a figure count up from zero when it mounts: each new selection,
// and each time a monitor wakes. Letters glued to a digit (Q2) stay put;
// grouping and decimals match the final text, which is what readers hear.
const DIGITS = /\d[\d,]*(?:\.\d+)?/g;
function counted(text, k) {
  const e = 1 - (1 - k) ** 3;
  return text.replace(DIGITS, (m, at) => {
    if (at > 0 && /[A-Za-z]/.test(text[at - 1])) return m;
    const dec = (m.split('.')[1] || '').length;
    const v = Number(m.replace(/,/g, '')) * e;
    return m.includes(',')
      ? v.toLocaleString(text.includes('₹') ? 'en-IN' : 'en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec })
      : v.toFixed(dec);
  });
}
function useCount(text) {
  const [k, setK] = useState(1);
  useLayoutEffect(() => {
    if (!/\d/.test(text) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let raf = 0;
    let t0 = 0;
    // Reset before paint, so the count starts at zero without flashing the final value.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setK(0);
    const step = (now) => {
      t0 ||= now;
      const x = Math.min(1, (now - t0) / 750);
      setK(x);
      if (x < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [text]);
  return k >= 1 ? text : counted(text, k);
}

// A measured number. "20.9% → 0.5%" keeps its before-value small and its result large.
export function Figure({ value, label }) {
  const parts = value.split(' → ');
  const to = parts[parts.length - 1];
  const shown = useCount(to);
  const size = parts.length > 1 || to.length > 8 ? 'l' : to.length > 5 ? 'm' : 's';
  return (
    <li className="scr-fig" data-size={size}>
      <strong className="scr-fig__value" data-counting={shown !== to || undefined}>
        {parts.length > 1 && <span className="scr-fig__from">{parts[0]} → </span>}
        <span aria-hidden="true">{shown}</span>
        <span className="sr-only">{to}</span>
      </strong>
      <span className="scr-fig__label">{label}</span>
    </li>
  );
}

// The stack as chips, each with its tool's own mark where it has one.
export function Stack({ items }) {
  return (
    <ul className="scr-stack" aria-label="Stack">
      {items.map((s) => <li key={s}><TechIcon name={s} />{s}</li>)}
    </ul>
  );
}

// Copy marks its key phrases with **double stars**; they render in the
// entry's own colour.
// What was done, a few points at a time: all of them at once was a wall of text on
// a phone, and on a monitor, which does not scroll, the last ones fell off the end.
// A page holds up to three, fewer when they are long. A phone opens the rest under
// the first page; a monitor turns to the next.
const pagesOf = (items) => items.reduce((pages, p) => {
  const at = pages.at(-1);
  if (at.length && (at.length === 3 || at.join('').length + p.length > 540)) pages.push([p]);
  else at.push(p);
  return pages;
}, [[]]);
export function Points({ items, className, variant }) {
  const [page, setPage] = useState(0);
  const flow = variant === 'flow';
  const pages = pagesOf(items);
  const shown = flow && page ? items : pages[page];
  const next = (page + 1) % (flow ? 2 : pages.length);
  return (
    <>
      <ul className={className}>
        {items.map((p) => <li key={p} hidden={!shown.includes(p)}><Rich text={p} /></li>)}
      </ul>
      {pages.length > 1 && (
        <button type="button" className="scr-more" aria-expanded={flow ? page === 1 : undefined} onClick={() => setPage(next)}>
          {flow ? (page ? 'Show less' : `${items.length - pages[0].length} more`) : `More (${page + 1} of ${pages.length})`}
        </button>
      )}
    </>
  );
}

export function Rich({ text }) {
  return text.split('**').map((t, i) => (i % 2 ? <strong key={i} className="scr-em">{t}</strong> : t));
}

// Photos that run beside an entry: a slow crossfade with a slight drift, a
// caption, and dots to pick one. Hover holds it; reduced motion keeps it still.
export function Gallery({ items }) {
  const [n, setN] = useState(0);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (items.length < 2 || held || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => setN((k) => (k + 1) % items.length), 4200);
    return () => clearInterval(t);
  }, [items.length, held]);
  const g = items[n] ?? items[0];
  return (
    <figure className="scr-gal" onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)}>
      <div className="scr-gal__frame">
        {items.map((x, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={x.src} src={x.src} alt={i === n ? x.alt : ''} aria-hidden={i !== n || undefined} data-on={i === n || undefined} style={x.pos ? { objectPosition: x.pos } : undefined} loading="lazy" fetchPriority="low" decoding="async" />
        ))}
      </div>
      <figcaption className="scr-gal__cap">
        <span key={n} className="scr-gal__text">{g.caption}</span>
        {items.length > 1 && (
          <span className="scr-gal__dots">
            {items.map((x, i) => (
              <button key={x.src} type="button" aria-label={`Photo ${i + 1} of ${items.length}`} aria-pressed={i === n} onClick={() => setN(i)} />
            ))}
          </span>
        )}
      </figcaption>
    </figure>
  );
}
