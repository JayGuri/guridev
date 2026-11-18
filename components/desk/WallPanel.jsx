'use client';

// The side panel that opens after a second click on something on the wall.
// Each fact is printed on a ticket stub, with its year on the stub; "Another one"
// tears off the next. Facts come from WALL in lib/content.js.

import { useEffect, useRef, useState } from 'react';
import { WALL } from '@/lib/content';
import './wall.css';

// The year a fact is about, for the stub. Facts without one get their number.
const yearOf = (s) => s.match(/\b(18|19|20)\d{2}\b/)?.[0];

export default function WallPanel({ id, onClose }) {
  const item = id ? WALL[id] : null;
  const [k, setK] = useState(0);
  const closeRef = useRef(null);

  // Start at a random fact each time the panel opens.
  useEffect(() => {
    if (!item?.facts.length) return undefined;
    const raf = requestAnimationFrame(() => setK(Math.floor(Math.random() * item.facts.length)));
    return () => cancelAnimationFrame(raf);
  }, [item]);

  useEffect(() => {
    if (!item?.facts.length) return undefined;
    const back = document.activeElement;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (back?.isConnected) back.focus?.({ preventScroll: true });
    };
  }, [item, onClose]);

  const open = Boolean(item?.facts.length);
  const n = item?.facts.length ?? 0;
  const fact = open ? item.facts[k] : '';
  const year = yearOf(fact);

  return (
    <aside
      className="wall-panel"
      data-open={open || undefined}
      data-id={id || undefined}
      role="dialog"
      aria-label={item?.title ?? 'Wall'}
      inert={!open}
      data-lenis-prevent
    >
      {open && (
        <>
          <header className="wall-panel__head">
            <div>
              <h3>{item.title}</h3>
              <p>{item.kicker}</p>
            </div>
            <button ref={closeRef} type="button" className="wall-panel__close" onClick={onClose} aria-label="Close, back to the desk">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
            </button>
          </header>

          <div className="wall-ticket" key={k} aria-live="polite">
            <div className="wall-ticket__stub" aria-hidden={year ? undefined : 'true'}>
              <span className="wall-ticket__year readout">{year ?? String(k + 1).padStart(2, '0')}</span>
              <span className="wall-ticket__club">{id === 'united' ? 'MUFC' : 'CUBE'}</span>
            </div>
            <p className="wall-ticket__fact">{fact}</p>
          </div>

          <div className="wall-panel__nav">
            <button type="button" onClick={() => setK((v) => (v + 1) % n)}>Another one</button>
            <span className="wall-panel__count readout">{k + 1} of {n}</span>
          </div>

          {item.project && (
            <section className="wall-panel__project">
              <h4>{item.project.name}</h4>
              <p>{item.project.line}</p>
              <ul>
                {item.project.bits.map((b) => <li key={b}>{b}</li>)}
              </ul>
              <a href={item.project.href} target="_blank" rel="noopener noreferrer">
                Try it live
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5" /></svg>
              </a>
            </section>
          )}
        </>
      )}
    </aside>
  );
}
