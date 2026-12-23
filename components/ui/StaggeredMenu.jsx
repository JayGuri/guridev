'use client';

// Site navigation. Adapted from React Bits' StaggeredMenu (JS + CSS variant,
// https://reactbits.dev/r/StaggeredMenu-JS-CSS): same pre-layer sweep, staggered
// item rise and Menu/Close toggle, restyled for this site and extended with a
// wordmark, a scrim, Escape, a focus trap, `inert` while closed and Lenis-aware
// scroll locking. The motion is all CSS transitions on data-open
// (StaggeredMenu.css), so closing half way turns back from where it is. In-page
// links are scrolled by the global handler in components/effects/SmoothScroll.jsx.

import { useCallback, useEffect, useRef, useState } from 'react';
import { lockScroll, unlockScroll } from '@/lib/scroll';
import './StaggeredMenu.css';

const FOCUSABLE = 'a[href], button:not([disabled])';

export default function StaggeredMenu({
  colors,
  items,
  socialItems,
  wordmark,
  wordmarkLabel,
  email,
  accentColor,
  headerExtra,
  panelExtra,
}) {
  const [open, setOpen] = useState(false);
  const openRef = useRef(false);
  const panelRef = useRef(null);
  const toggleBtnRef = useRef(null);

  const setMenu = useCallback((target, { restoreFocus = true } = {}) => {
    if (openRef.current === target) return;
    openRef.current = target;
    setOpen(target);
    if (target) lockScroll();
    else {
      unlockScroll();
      if (restoreFocus) toggleBtnRef.current?.focus({ preventScroll: true });
    }
  }, []);

  // While open: Escape closes, Tab stays inside the toggle + panel.
  useEffect(() => {
    if (!open) return undefined;
    const panel = panelRef.current;
    const toggle = toggleBtnRef.current;
    const first = panel?.querySelector(FOCUSABLE);
    first?.focus({ preventScroll: true });

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMenu(false);
        return;
      }
      if (e.key !== 'Tab' || !panel || !toggle) return;
      const nodes = [toggle, ...panel.querySelectorAll(FOCUSABLE)];
      const index = nodes.indexOf(document.activeElement);
      const next = e.shiftKey
        ? index <= 0 ? nodes.length - 1 : index - 1
        : index === -1 || index === nodes.length - 1 ? 0 : index + 1;
      e.preventDefault();
      nodes[next].focus({ preventScroll: true });
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, setMenu]);

  // Release the scroll lock if the nav unmounts while open.
  useEffect(() => () => { if (openRef.current) unlockScroll(); }, []);

  return (
    <div
      className="staggered-menu-wrapper"
      style={{ '--sm-accent': accentColor }}
      data-open={open || undefined}
    >
      <div className="sm-scrim" aria-hidden="true" onClick={() => setMenu(false)} />
      <div className="sm-prelayers" aria-hidden="true">
        {colors.map((c, i) => (
          <div key={c} className="sm-prelayer" style={{ background: c, '--i': i }} />
        ))}
      </div>

      <header className="staggered-menu-header">
        <a
          className="sm-wordmark"
          href="#hero"
          aria-label={wordmarkLabel}
          onClick={() => setMenu(false, { restoreFocus: false })}
        >
          {wordmark}
        </a>
        <span className="sm-header-end">
        {headerExtra}
        <button
          ref={toggleBtnRef}
          className="sm-toggle"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="staggered-menu-panel"
          onClick={() => setMenu(!openRef.current)}
          type="button"
        >
          <span className="sm-toggle-textWrap" aria-hidden="true">
            <span className="sm-toggle-textInner">
              <span className="sm-toggle-line">Menu</span>
              <span className="sm-toggle-line">Close</span>
            </span>
          </span>
          <span className="sm-icon" aria-hidden="true">
            <span className="sm-icon-line" />
            <span className="sm-icon-line sm-icon-line-v" />
          </span>
        </button>
        </span>
      </header>

      <nav
        id="staggered-menu-panel"
        ref={panelRef}
        className="staggered-menu-panel"
        aria-label="Main"
        inert={!open}
        data-lenis-prevent
      >
        <div className="sm-panel-inner">
          <ul className="sm-panel-list" role="list">
            {items.map((it, i) => (
              <li className="sm-panel-itemWrap" key={it.link} style={{ '--i': i }}>
                <a className="sm-panel-item" href={it.link} onClick={() => setMenu(false, { restoreFocus: false })}>
                  <span className="sm-panel-itemLabel">{it.label}</span>
                </a>
              </li>
            ))}
          </ul>

          <div className="sm-socials">
            <h2 className="sm-socials-title">Elsewhere</h2>
            <ul className="sm-socials-list" role="list">
              <li>
                <a href={`mailto:${email}`} className="sm-socials-link">Email</a>
              </li>
              {socialItems.map((s) => (
                <li key={s.link}>
                  <a href={s.link} target="_blank" rel="noopener noreferrer" className="sm-socials-link">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          {panelExtra}
        </div>
      </nav>
    </div>
  );
}
