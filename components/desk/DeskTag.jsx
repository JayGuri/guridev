'use client';

// The tag that pins beside a desk object after a click: its name, one line about
// Jay, and at most one action. The camera has already slid the object to the
// left (or up, on tall screens), so the tag sits in the space that leaves.
// Content comes from DESK in lib/content.js.

import { useEffect, useRef, useState } from 'react';
import { DESK } from '@/lib/content';
import { scramble } from '@/lib/commands';
import { scrollToHash } from '@/lib/scroll';

export default function DeskTag({ id, onClose }) {
  const item = id && DESK[id]?.line ? DESK[id] : null;
  const [mix, setMix] = useState(null);
  const closeRef = useRef(null);

  // On open: clear the old scramble and move focus into the tag. On close: hand
  // focus back to whatever had it (the keyboard row, for keyboard users).
  useEffect(() => {
    if (!item) return undefined;
    const back = document.activeElement;
    const raf = requestAnimationFrame(() => {
      setMix(null);
      closeRef.current?.focus({ preventScroll: true });
    });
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
    if (!a) return;
    if (a.kind === 'scramble') { setMix(scramble()); return; }
    if (a.kind === 'scroll') { onClose(); setTimeout(() => scrollToHash(a.href), 60); }
  };

  return (
    <aside className="desk-tag" data-open={item ? true : undefined} inert={!item} aria-live="polite" aria-label={item?.name}>
      {item && (
        <div className="desk-tag__card" key={id}>
          <header className="desk-tag__head">
            <h3>{item.name}</h3>
            <button ref={closeRef} type="button" className="desk-tag__close" onClick={onClose} aria-label="Close, back to the desk">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
            </button>
          </header>
          {item.photo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="desk-tag__photo" src={item.photo.src} alt={item.photo.alt} width={item.photo.w || 1179} height={item.photo.h || 1280} loading="lazy" />
          )}
          <p className="desk-tag__line">{item.line}</p>
          {item.credit && (
            <p className="desk-tag__credit">
              <a href={item.credit.href} target="_blank" rel="noopener noreferrer">{item.credit.text}</a>
            </p>
          )}
          {item.list && (
            <ul className="desk-tag__list">
              {item.list.map((x) => <li key={x}>{x}</li>)}
            </ul>
          )}
          {mix && <p className="desk-tag__mix readout">{mix}</p>}
          {item.action && (item.action.kind === 'link' ? (
            <a className="desk-tag__act" href={item.action.href} target="_blank" rel="noopener noreferrer">
              {item.action.label}
            </a>
          ) : (
            <button type="button" className="desk-tag__act" onClick={act}>
              {mix && item.action.kind === 'scramble' ? 'Another scramble' : item.action.label}
            </button>
          ))}
        </div>
      )}
    </aside>
  );
}
