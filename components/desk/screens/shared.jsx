'use client';

import { useContext, useEffect, useRef } from 'react';
import { SCREENS, SCREEN_ORDER } from '@/lib/content';
import { DeskContext } from '@/components/desk/deskContext';
import './screens.css';
import './screens-live.css';

export const clamp = (i, n) => Math.min(Math.max(Number.isFinite(i) ? Math.trunc(i) : 0, 0), n - 1);

// The OS-level window every screen shares: a macOS-style title bar, then the app.
// On a monitor the traffic lights work (close and minimise go back to the desk,
// zoom moves to the next monitor) and the three monitors show up as window tabs.
const LIGHTS = [
  { k: 'close', label: 'Close, back to the desk', glyph: '×' },
  { k: 'min', label: 'Minimise, back to the desk', glyph: '−' },
  { k: 'zoom', label: 'Next monitor', glyph: '+' },
];

export function Frame({ id, variant, children }) {
  const s = SCREENS[id];
  const desk = useContext(DeskContext);
  const live = desk && variant !== 'flow';
  const act = (k) => (k === 'zoom' ? desk.jump((desk.index + 1) % SCREEN_ORDER.length) : desk.exit());

  return (
    <section
      className={`scr scr--${variant === 'flow' ? 'flow' : 'monitor'} scr--${id}`}
      style={{ '--accent': s.color }}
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
                style={{ '--tab': SCREENS[sid].color }}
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
    </section>
  );
}

// Controlled tablist. Arrow keys, Home and End move the selection and the focus.
export function Rail({ uid, label, items, active, onSelect, vertical, className = '', render }) {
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
      style={{ '--i': active, '--n': items.length }}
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

// A measured number. "20.9% → 0.5%" keeps its before-value small and its result large.
export function Figure({ value, label }) {
  const parts = value.split(' → ');
  const to = parts[parts.length - 1];
  const size = parts.length > 1 || to.length > 8 ? 'l' : to.length > 5 ? 'm' : 's';
  return (
    <li className="scr-fig" data-size={size}>
      <strong className="scr-fig__value">
        {parts.length > 1 && <span className="scr-fig__from">{parts[0]} → </span>}
        {to}
      </strong>
      <span className="scr-fig__label">{label}</span>
    </li>
  );
}

export function Stack({ items }) {
  return (
    <ul className="scr-stack" aria-label="Stack">
      {items.map((s) => <li key={s}>{s}</li>)}
    </ul>
  );
}
