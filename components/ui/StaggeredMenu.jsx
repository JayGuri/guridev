'use client';

// Site navigation. Adapted from React Bits' StaggeredMenu (JS + CSS variant,
// https://reactbits.dev/r/StaggeredMenu-JS-CSS): same pre-layer sweep, staggered
// item rise and Menu/Close toggle, restyled for this site and extended with a
// wordmark, a scrim, Escape, a focus trap, `inert` while closed and Lenis-aware
// scroll locking. In-page links are scrolled by the global handler in
// components/effects/SmoothScroll.jsx.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { lockScroll, unlockScroll } from '@/lib/scroll';
import './StaggeredMenu.css';

const FOCUSABLE = 'a[href], button:not([disabled])';

export default function StaggeredMenu({
  position = 'right',
  colors = ['#7C6FF7', '#E8935A'],
  items = [],
  socialItems = [],
  displaySocials = true,
  displayItemNumbering = false,
  wordmark = 'JG',
  wordmarkLabel = 'Home',
  wordmarkHref = '#hero',
  email,
  accentColor = '#A99FFA',
  closeOnClickAway = true,
  onMenuOpen,
  onMenuClose,
  headerExtra = null,
}) {
  const [open, setOpen] = useState(false);
  const openRef = useRef(false);
  const rootRef = useRef(null);
  const panelRef = useRef(null);
  const preLayersRef = useRef(null);
  const preLayerElsRef = useRef([]);
  const plusHRef = useRef(null);
  const plusVRef = useRef(null);
  const iconRef = useRef(null);
  const textInnerRef = useRef(null);
  const toggleBtnRef = useRef(null);
  const [textLines, setTextLines] = useState(['Menu', 'Close']);

  const openTlRef = useRef(null);
  const closeTweenRef = useRef(null);
  const spinTweenRef = useRef(null);
  const textCycleAnimRef = useRef(null);
  const reduceRef = useRef(false);

  const offscreen = position === 'left' ? -100 : 100;

  useLayoutEffect(() => {
    reduceRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = gsap.context(() => {
      const panel = panelRef.current;
      const preContainer = preLayersRef.current;
      if (!panel) return;
      const preLayers = preContainer ? Array.from(preContainer.querySelectorAll('.sm-prelayer')) : [];
      preLayerElsRef.current = preLayers;
      // x: 0 clears the CSS translateX the panel starts with, so xPercent is the only offset.
      gsap.set([panel, ...preLayers], { x: 0, xPercent: offscreen });
      gsap.set(plusHRef.current, { transformOrigin: '50% 50%', rotate: 0 });
      gsap.set(plusVRef.current, { transformOrigin: '50% 50%', rotate: 90 });
      gsap.set(iconRef.current, { rotate: 0, transformOrigin: '50% 50%' });
      gsap.set(textInnerRef.current, { yPercent: 0 });
    });
    return () => ctx.revert();
  }, [offscreen]);

  const resetContent = useCallback((panel) => {
    gsap.set(panel.querySelectorAll('.sm-panel-itemLabel'), { yPercent: 140, rotate: 10 });
    gsap.set(panel.querySelectorAll('.sm-panel-list[data-numbering] .sm-panel-item'), { '--sm-num-opacity': 0 });
    gsap.set(panel.querySelectorAll('.sm-socials-title'), { opacity: 0 });
    gsap.set(panel.querySelectorAll('.sm-socials-link'), { y: 25, opacity: 0 });
  }, []);

  const playOpen = useCallback(() => {
    const panel = panelRef.current;
    const layers = preLayerElsRef.current;
    if (!panel) return;

    openTlRef.current?.kill();
    closeTweenRef.current?.kill();
    closeTweenRef.current = null;

    const itemEls = Array.from(panel.querySelectorAll('.sm-panel-itemLabel'));
    const numberEls = Array.from(panel.querySelectorAll('.sm-panel-list[data-numbering] .sm-panel-item'));
    const socialTitles = Array.from(panel.querySelectorAll('.sm-socials-title'));
    const socialLinks = Array.from(panel.querySelectorAll('.sm-socials-link'));
    resetContent(panel);

    const tl = gsap.timeline({ paused: true });
    layers.forEach((el, i) => {
      tl.fromTo(el, { xPercent: offscreen }, { xPercent: 0, duration: 0.5, ease: 'power4.out' }, i * 0.07);
    });
    const lastTime = layers.length ? (layers.length - 1) * 0.07 : 0;
    const panelInsertTime = lastTime + (layers.length ? 0.08 : 0);
    const panelDuration = 0.65;
    tl.fromTo(panel, { xPercent: offscreen }, { xPercent: 0, duration: panelDuration, ease: 'power4.out' }, panelInsertTime);

    const itemsStart = panelInsertTime + panelDuration * 0.15;
    if (itemEls.length) {
      tl.to(itemEls, { yPercent: 0, rotate: 0, duration: 1, ease: 'power4.out', stagger: 0.08 }, itemsStart);
    }
    if (numberEls.length) {
      tl.to(numberEls, { '--sm-num-opacity': 1, duration: 0.6, ease: 'power2.out', stagger: 0.08 }, itemsStart + 0.1);
    }
    const socialsStart = panelInsertTime + panelDuration * 0.4;
    if (socialTitles.length) {
      tl.to(socialTitles, { opacity: 1, duration: 0.5, ease: 'power2.out' }, socialsStart);
    }
    if (socialLinks.length) {
      tl.to(
        socialLinks,
        {
          y: 0,
          opacity: 1,
          duration: 0.55,
          ease: 'power3.out',
          stagger: 0.06,
          onComplete: () => gsap.set(socialLinks, { clearProps: 'opacity' }),
        },
        socialsStart + 0.04
      );
    }

    openTlRef.current = tl;
    if (reduceRef.current) tl.progress(1);
    else tl.play(0);
  }, [offscreen, resetContent]);

  const playClose = useCallback(() => {
    openTlRef.current?.kill();
    openTlRef.current = null;
    const panel = panelRef.current;
    if (!panel) return;
    closeTweenRef.current?.kill();
    closeTweenRef.current = gsap.to([...preLayerElsRef.current, panel], {
      xPercent: offscreen,
      duration: reduceRef.current ? 0 : 0.32,
      ease: 'power3.in',
      overwrite: 'auto',
      onComplete: () => resetContent(panel),
    });
  }, [offscreen, resetContent]);

  const animateToggle = useCallback((opening) => {
    const reduce = reduceRef.current;
    spinTweenRef.current?.kill();
    spinTweenRef.current = gsap.to(iconRef.current, {
      rotate: opening ? 225 : 0,
      duration: reduce ? 0 : opening ? 0.8 : 0.35,
      ease: opening ? 'power4.out' : 'power3.inOut',
      overwrite: 'auto',
    });

    const inner = textInnerRef.current;
    if (!inner) return;
    textCycleAnimRef.current?.kill();
    const from = opening ? 'Menu' : 'Close';
    const to = opening ? 'Close' : 'Menu';
    const seq = reduce ? [to] : [from, to, from, to];
    setTextLines(seq);
    gsap.set(inner, { yPercent: 0 });
    if (seq.length > 1) {
      textCycleAnimRef.current = gsap.to(inner, {
        yPercent: -((seq.length - 1) / seq.length) * 100,
        duration: 0.5 + seq.length * 0.07,
        ease: 'power4.out',
      });
    }
  }, []);

  const setMenu = useCallback(
    (target, { restoreFocus = true } = {}) => {
      if (openRef.current === target) return;
      openRef.current = target;
      setOpen(target);
      if (target) {
        lockScroll();
        onMenuOpen?.();
        playOpen();
      } else {
        unlockScroll();
        onMenuClose?.();
        playClose();
        if (restoreFocus) toggleBtnRef.current?.focus({ preventScroll: true });
      }
      animateToggle(target);
    },
    [playOpen, playClose, animateToggle, onMenuOpen, onMenuClose]
  );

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

  const layers = colors?.length ? colors.slice(0, 3) : ['#17171C'];

  return (
    <div
      ref={rootRef}
      className="staggered-menu-wrapper"
      style={{ '--sm-accent': accentColor }}
      data-position={position}
      data-open={open || undefined}
    >
      <div
        className="sm-scrim"
        aria-hidden="true"
        onClick={closeOnClickAway ? () => setMenu(false) : undefined}
      />
      <div ref={preLayersRef} className="sm-prelayers" aria-hidden="true">
        {layers.map((c, i) => (
          <div key={i} className="sm-prelayer" style={{ background: c }} />
        ))}
      </div>

      <header className="staggered-menu-header">
        <a
          className="sm-wordmark"
          href={wordmarkHref}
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
            <span ref={textInnerRef} className="sm-toggle-textInner">
              {textLines.map((l, i) => (
                <span className="sm-toggle-line" key={i}>
                  {l}
                </span>
              ))}
            </span>
          </span>
          <span ref={iconRef} className="sm-icon" aria-hidden="true">
            <span ref={plusHRef} className="sm-icon-line" />
            <span ref={plusVRef} className="sm-icon-line sm-icon-line-v" />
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
          <ul className="sm-panel-list" role="list" data-numbering={displayItemNumbering || undefined}>
            {items.map((it) => (
              <li className="sm-panel-itemWrap" key={it.link}>
                <a
                  className="sm-panel-item"
                  href={it.link}
                  style={it.accent ? { '--sm-accent': it.accent } : undefined}
                  onClick={() => setMenu(false, { restoreFocus: false })}
                >
                  <span className="sm-panel-itemLabel">{it.label}</span>
                </a>
              </li>
            ))}
          </ul>

          {displaySocials && (socialItems.length > 0 || email) && (
            <div className="sm-socials">
              <h2 className="sm-socials-title">Elsewhere</h2>
              <ul className="sm-socials-list" role="list">
                {email && (
                  <li>
                    <a href={`mailto:${email}`} className="sm-socials-link">Email</a>
                  </li>
                )}
                {socialItems.map((s) => (
                  <li key={s.link}>
                    <a href={s.link} target="_blank" rel="noopener noreferrer" className="sm-socials-link">
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </nav>
    </div>
  );
}
