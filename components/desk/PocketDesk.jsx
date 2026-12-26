'use client';

// What a phone puts around the 3D desk: at a monitor, a card under it with the thing
// it is showing, and on a tap the whole of that monitor as a sheet, which stops
// below the monitor so the desk stays in view.

import { useEffect, useRef } from 'react';
import { lockScroll, unlockScroll } from '@/lib/scroll';
import { SCREENS, SCREEN_ORDER } from '@/lib/content';
import { Rich } from '@/components/desk/screens/shared';
import { pocketItem, pocketRect } from '@/components/desk/pocket';
import './pocket.css';

const Chevron = ({ back }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true"><path d={back ? 'M10 3L5 8l5 5' : 'M6 3l5 5-5 5'} /></svg>
);

export default function PocketDesk({ stageRef, active, item, count, onStep, onOpen, open, onClose, children }) {
  const sheetRef = useRef(null);
  const it = active >= 0 ? pocketItem(active, item) : null;

  // Where the scene puts the monitor, for the card and the sheet to keep clear of.
  useEffect(() => {
    const stage = stageRef.current;
    const ro = new ResizeObserver(() => {
      const r = pocketRect(stage.clientWidth, stage.clientHeight);
      stage.style.setProperty('--mon-b', `${Math.round(r.y + r.h)}px`);
      stage.style.setProperty('--mon-r', `${Math.round(r.x + r.w)}px`);
    });
    ro.observe(stage);
    return () => ro.disconnect();
  }, [stageRef]);

  useEffect(() => {
    if (!open) return undefined;
    const sheet = sheetRef.current;
    lockScroll();
    sheet.showModal();
    sheet.scrollTop = 0;
    return () => { sheet.close(); unlockScroll(); };
  }, [open]);

  return (
    <>
      <div className="pocket-card" data-show={it ? true : undefined} inert={!it}>
        {it && (
          <div className="pocket-card__in" key={it.id} style={{ '--hue': it.hue }}>
            {it.meta.length > 0 && <p className="pocket-card__meta">{it.meta.map((m) => <span key={m}>{m}</span>)}</p>}
            <h3 className="pocket-card__name">{it.name}</h3>
            <p className="pocket-card__line"><Rich text={it.line} /></p>
            {it.stats.length > 0 && (
              <ul className="pocket-card__stats">
                {it.stats.slice(0, 2).map((s) => <li key={s.label}><b>{s.value}</b><span>{s.label}</span></li>)}
              </ul>
            )}
          </div>
        )}
        {it && (
          <div className="pocket-card__row" style={{ '--hue': it.hue }}>
            <button type="button" className="pocket-card__open" onClick={onOpen}>Read more</button>
            <span className="pocket-card__step">
              <button type="button" aria-label="Previous" disabled={active === 0 && item === 0} onClick={() => onStep(item - 1)}><Chevron back /></button>
              <span className="readout">{item + 1} / {count}</span>
              <button type="button" aria-label="Next" disabled={active === SCREEN_ORDER.length - 1 && item === count - 1} onClick={() => onStep(item + 1)}><Chevron /></button>
            </span>
          </div>
        )}
      </div>

      <dialog
        ref={sheetRef}
        className="pocket-sheet"
        aria-label={active >= 0 ? SCREENS[SCREEN_ORDER[active]].title : undefined}
        data-lenis-prevent
        onClose={onClose}
        onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      >
        {open && (
          <>
            <button type="button" className="pocket-sheet__close" onClick={onClose} aria-label="Close, back to the desk">
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
            </button>
            {children}
          </>
        )}
      </dialog>
    </>
  );
}
