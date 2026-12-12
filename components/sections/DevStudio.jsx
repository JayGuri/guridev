'use client';

// The desk section, and the page's first screen: the room, with my name over
// it. Decides the layout, reads scroll, and puts the three screens either on
// the 3D monitors (portals into RoomScene's DOM screens) or in normal flow.
//
//   boot     the server render and hydration: CSS media queries lay it out
//            as pinned or compact until the client knows which it is
//   pinned   desktop: full-viewport sticky stage, scroll flies the camera
//   compact  phones and portrait: short sticky stage on top, screens in flow
//   still    reduced motion: one static frame of the desk, screens in flow
//   flat     no WebGL: the still of the room, screens in flow

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';
import { useInView } from 'framer-motion';
import { track } from '@vercel/analytics';
import { SCREENS, SCREEN_ORDER, EXPERIENCE, PROJECTS, ABOUT, DESK, PERSON } from '@/lib/content';
import { useReducedMotion } from '@/lib/useReducedMotion';
import HeroName from '@/components/sections/HeroName';
import { buildTimeline, sample, unitsFor } from '@/components/desk/choreography';
import ExperienceScreen from '@/components/desk/screens/ExperienceScreen';
import ProjectsScreen from '@/components/desk/screens/ProjectsScreen';
import AboutScreen from '@/components/desk/screens/AboutScreen';
import PhotoReel from '@/components/desk/PhotoReel';
import WallPanel from '@/components/desk/WallPanel';
import DeskTag from '@/components/desk/DeskTag';
import { DeskContext } from '@/components/desk/deskContext';
import { mumbaiHour, mumbaiClock, daylight } from '@/lib/mumbai';
import '@/components/desk/desk.css';

const RoomScene = dynamic(() => import('@/components/effects/RoomScene'), { ssr: false });

const SCREEN_COMPONENTS = { experience: ExperienceScreen, projects: ProjectsScreen, about: AboutScreen };
const COUNTS = [EXPERIENCE.length, PROJECTS.length, ABOUT.length];
const TL = buildTimeline(COUNTS);
const IDLE = { w: [0, 0, 0], lift: 0 };
const NO_ITEMS = [0, 0, 0];
const REELS = ['columns', 'pan', 'strip'];
// Keys that move the page, so count as heading for the desk.
const SCROLL_KEYS = new Set(['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'PageDown', 'PageUp', ' ', 'Home', 'End']);

// ─── Layout: which of the four modes fits this device ────────────────────────
let webglOk;
function hasWebGL() {
  if (webglOk === undefined) {
    try { webglOk = !!document.createElement('canvas').getContext('webgl2'); } catch { webglOk = false; }
  }
  return webglOk;
}
function subscribeLayout(cb) {
  window.addEventListener('resize', cb);
  return () => window.removeEventListener('resize', cb);
}
function getLayout() {
  if (!hasWebGL()) return 'flat';
  const w = window.innerWidth, h = window.innerHeight;
  return w >= 900 && w / h >= 1.2 ? 'pinned' : 'compact';
}
const getServerLayout = () => 'boot';

// The room comes up with the page: dark, the devil's neon catches, then the
// lights (desk.css, .desk__poster). The live scene waits until that has
// played, so it never fades in over the middle of it.
const POWER_ON_MS = 1900;

function scrollPageTo(y, duration) {
  if (window.__lenis) window.__lenis.scrollTo(y, { duration });
  else window.scrollTo({ top: y, behavior: 'smooth' });
}

// "It is 21:40 in Mumbai, so the lamp is on." After mount only, so the server
// and the client render the same text; refreshed each minute.
function useMumbaiNote() {
  const [note, setNote] = useState('');
  useEffect(() => {
    const tick = () => {
      const day = daylight(mumbaiHour()) > 0.5;
      setNote(`It is ${mumbaiClock()} in Mumbai, so ${day ? 'it is daylight and the lamp is off' : 'the lamp is on'}.`);
    };
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, []);
  return note;
}

// The first screen's words. On a wide screen they sit over the room's dark
// floor and scroll away as the camera starts to move; on a narrow one they
// come under the strip of room. The lines under the name enter after it.
function DeskHero() {
  const note = useMumbaiNote();
  return (
    <header className="desk-hero">
      <p className="desk-hero__role hero-late">{PERSON.role}, {PERSON.location.split(',')[0]}</p>
      <HeroName name={PERSON.name} />
      <div className="desk-hero__side hero-late">
        <p className="desk-hero__lede">{PERSON.intro}</p>
        <p className="desk-hero__open">{PERSON.openTo}</p>
        <div className="desk-hero__actions">
          <a className="btn btn-primary" href={`mailto:${PERSON.email}`}>Email me</a>
          <a className="btn btn-ghost" href={PERSON.resume} target="_blank" rel="noopener">Resume (PDF)</a>
        </div>
      </div>
      <p className="desk-hero__cue hero-late">
        <span className="desk-hero__wide">Scroll to sit down at the three monitors, or click anything in the room.</span>
        <span className="desk-hero__narrow">Experience, projects and a bit about me, one screen each, below.</span>
        <span className="desk-hero__time">{note}</span>
      </p>
    </header>
  );
}

function Switcher({ active, items, showCount, onJump }) {
  return (
    <nav className="desk-switch" aria-label="Desk monitors">
      {SCREEN_ORDER.map((id, i) => (
        <button
          key={id}
          type="button"
          className="desk-switch__item"
          aria-current={active === i ? 'true' : undefined}
          onClick={() => onJump(i)}
        >
          {SCREENS[id].title}
          {showCount && active === i && (
            <span className="desk-switch__count">{items[i] + 1} / {COUNTS[i]}</span>
          )}
        </button>
      ))}
    </nav>
  );
}

const WALL_NAMES = { united: 'Manchester United', cube: 'Cubes, and CubePalm', quote: 'The question' };

// A small caption at the foot of the stage that says what the thing under the
// pointer will do.
function WallHint({ wall }) {
  let text = null;
  if (wall.open || DESK[wall.focus]?.line) text = null;
  else if (wall.focus && WALL_NAMES[wall.focus]) {
    text = wall.focus === 'quote'
      ? 'Esc or click anywhere to step back'
      : 'Click it again for more. Esc to step back';
  } else if (wall.hover && WALL_NAMES[wall.hover]) text = `${WALL_NAMES[wall.hover]}. Click to look closer`;
  else if (wall.hover && DESK[wall.hover]) text = DESK[wall.hover].name;
  return (
    <p className="desk-wallhint" data-show={text ? true : undefined} aria-live="polite">
      {text}
    </p>
  );
}

// Everything the pointer can click, for keyboard users: a row of buttons that
// stays out of sight until Tab reaches it (like a skip link).
const THINGS = [
  ['cubes', 'The cube stack'], ['mirror', 'Mirror cube'], ['bat', 'Table tennis bat'],
  ['pi', 'Dev board'], ['keyboard', 'Keyboard: open the console'], ['mat', 'Desk mat'],
  ['note-buoy', 'Note: buoy'], ['note-cubepalm', 'Note: CubePalm'], ['note-paper', 'Note: paper'],
  ['fuel', 'Coffee and a white Monster'], ['camera', 'Camera'], ['drone', 'Drone: fly it'],
  ['gavel', 'Gavel'], ['trophy', 'Trophies'],
  ['pin', 'Lions Club pin'], ['lamp', 'Lamp: switch it'], ['books', 'The shelf'],
  ['window', 'Window: Mumbai, right now'],
  ['ramos', 'Ramos poster'], ['dataverse', 'Into the Data-verse'], ['stanlee', 'Stan Lee print'],
  ['clock', 'Clock: Mumbai time'], ['ronaldo', 'Ronaldo poster'],
  ['united', 'Manchester United'], ['cube', 'Cube poster'], ['quote', 'The question'],
];
function DeskKeys() {
  return (
    <nav className="desk-keys" aria-label="Things on the desk and the wall">
      {THINGS.map(([id, label]) => (
        <button
          key={id}
          type="button"
          className="desk-keys__btn"
          onClick={() => window.dispatchEvent(new CustomEvent('desk:pick', { detail: { id } }))}
        >
          {label}
        </button>
      ))}
    </nav>
  );
}

export default function DevStudio() {
  const layout  = useSyncExternalStore(subscribeLayout, getLayout, getServerLayout);
  const reduced = useReducedMotion();
  const [failed, setFailed] = useState(false);
  const mode = failed || layout === 'flat' ? 'flat' : reduced ? 'still' : layout;
  const pinned = mode === 'pinned';

  const sectionRef = useRef(null);
  // The monitors' photo reels load once the desk is in view (straight away on
  // the home page, which opens on it).
  const near = useInView(sectionRef, { once: true, margin: '0px 0px -12% 0px' });
  const stageRef   = useRef(null);
  const fadeRef    = useRef(null);
  const blockRefs  = useRef([]);
  const frameRef   = useRef(null);

  const [screenEls, setScreenEls] = useState(null);   // DOM screens handed up by RoomScene
  const [active, setActive]       = useState(-1);     // monitor the visitor is at
  const [scrollItems, setScrollItems] = useState(NO_ITEMS); // pinned: driven by scroll
  const [flowItems, setFlowItems]     = useState(NO_ITEMS); // flow: driven by clicks

  const onFail = useCallback(() => setFailed(true), []);

  // three.js and the scene build are one long main-thread task (seconds on a
  // mid-range phone), so the page never pays for it on load: it builds at the
  // first sign of a person while the desk is in view (a mouse move, a scroll,
  // a touch, a scrolling key), and on a desktop also once the page has sat
  // idle a moment. Never before the room has powered on. Until then, and
  // while it builds, the stage shows a still of the same view. Shortcuts
  // (Ctrl + K, ?) and anything done in the console or the menu do not count:
  // building then would stall what the person just asked for.
  const [sceneReady, setSceneReady] = useState(false);
  useEffect(() => {
    if (mode === 'flat' || mode === 'boot' || sceneReady) return undefined;
    let inView = false, wanted = false, timer = 0;
    const build = () => {
      if (!inView || !wanted || timer) return;
      timer = setTimeout(() => setSceneReady(true), Math.max(0, POWER_ON_MS - performance.now()));
    };
    const go = (e) => {
      if (e?.target?.closest?.('.con, .staggered-menu-wrapper')) return;
      if (e?.type === 'keydown' && (e.ctrlKey || e.metaKey || e.altKey || !SCROLL_KEYS.has(e.key))) return;
      wanted = true;
      build();
    };
    const io = new IntersectionObserver(([e]) => { inView = e.isIntersecting; build(); });
    if (sectionRef.current) io.observe(sectionRef.current);
    const intent = ['pointermove', 'wheel', 'scroll', 'keydown', 'pointerdown', 'touchstart'];
    intent.forEach((ev) => window.addEventListener(ev, go, { passive: true }));
    const idle = mode === 'pinned' ? setTimeout(go, POWER_ON_MS + 1200) : 0;
    return () => {
      io.disconnect();
      clearTimeout(idle);
      clearTimeout(timer);
      intent.forEach((ev) => window.removeEventListener(ev, go));
    };
  }, [mode, sceneReady]);

  // The wall: hover names a thing, a click flies to it, a second click opens
  // its panel (RoomScene reports all three through onWall).
  const [wall, setWall] = useState({ hover: null, focus: null, open: null });
  const onWall = useCallback(({ type, id }) => {
    setWall((w) => {
      if (type === 'hover') return w.hover === id ? w : { ...w, hover: id };
      if (type === 'focus') return { hover: w.hover, focus: id, open: null };
      if (type === 'open') return { ...w, open: id };
      return { hover: null, focus: null, open: null };
    });
  }, []);
  useEffect(() => {
    document.body.classList.toggle('desk-wall', Boolean(wall.focus));
    return () => document.body.classList.remove('desk-wall');
  }, [wall.focus]);
  const closeWall = useCallback(() => {
    setWall({ hover: null, focus: null, open: null });
    window.dispatchEvent(new Event('desk:wall-release'));
  }, []);
  const screenElsRef = useRef(null);
  useEffect(() => { screenElsRef.current = screenEls; }, [screenEls]);

  // The scene calls frameRef.current() once per rendered frame. It reads one
  // rect (three in compact), and only touches React state when the monitor or
  // item actually changes.
  useEffect(() => {
    let ro = null;
    if (mode === 'pinned') {
      let lastKey = '';
      let lastFade = -1, lastDocked = false, lastFocus = -2;
      // The section's page offset and height, measured only when something
      // resizes, so the per-frame read below never forces a layout.
      const geom = { top: 0, height: 0 };
      const measure = () => {
        const sec = sectionRef.current;
        if (!sec) return;
        const r = sec.getBoundingClientRect();
        geom.top = r.top + window.scrollY;
        geom.height = r.height;
      };
      measure();
      ro = new ResizeObserver(measure);
      ro.observe(document.body);
      if (sectionRef.current) ro.observe(sectionRef.current);
      frameRef.current = () => {
        if (!sectionRef.current) return IDLE;
        const y = window.__lenis?.animatedScroll ?? window.scrollY;
        const span = geom.height - window.innerHeight;
        const s = sample(TL, span > 0 ? ((y - geom.top) / span) * TL.total : 0);

        const key = `${s.active}|${s.items.join()}`;
        if (key !== lastKey) {
          lastKey = key;
          setActive(s.active);
          setScrollItems(s.items);
        }
        // The CSS 3D layer does not depth-sort reliably, so while one monitor
        // fills the view the other two DOM screens are hidden outright.
        const focus = s.w.findIndex((v) => v > 0.6);
        const els = screenElsRef.current;
        if (els && focus !== lastFocus) {
          lastFocus = focus;
          SCREEN_ORDER.forEach((id, i) => {
            els[id].style.visibility = focus >= 0 && i !== focus ? 'hidden' : '';
          });
        }
        const docked = Math.max(s.w[0], s.w[1], s.w[2]) > 0.9;
        if (docked !== lastDocked) {
          lastDocked = docked;
          document.body.classList.toggle('desk-docked', docked);
        }
        const fade = 1 - Math.min(1, s.w[0] + s.w[1] + s.w[2]);
        if (Math.abs(fade - lastFade) > 0.004 && fadeRef.current) {
          lastFade = fade;
          fadeRef.current.style.opacity = fade;
        }
        return s;
      };
    } else if (mode === 'compact') {
      let last = -2;
      let out = IDLE;
      frameRef.current = () => {
        const stage = stageRef.current;
        if (!stage) return IDLE;
        // The monitor shown is the one whose block crosses a line a little
        // below the sticky stage.
        const stageH = stage.clientHeight;
        const line = stageH + (window.innerHeight - stageH) * 0.3;
        let now = -1;
        blockRefs.current.forEach((el, i) => {
          if (!el) return;
          const r = el.getBoundingClientRect();
          if (r.top <= line && r.bottom > line) now = i;
        });
        if (now !== last) {
          last = now;
          out = { w: COUNTS.map((_, i) => (i === now ? 1 : 0)), lift: 0 };
          setActive(now);
        }
        return out;
      };
    } else {
      frameRef.current = null;
    }
    return () => {
      ro?.disconnect();
      frameRef.current = null;
      document.body.classList.remove('desk-docked');
    };
  }, [mode]);

  const jumpPinned = useCallback((screen, item, quick) => {
    const sec = sectionRef.current;
    if (!sec) return;
    const r = sec.getBoundingClientRect();
    const y = window.scrollY + r.top + (unitsFor(TL, screen, item) / TL.total) * (r.height - window.innerHeight);
    scrollPageTo(y, quick ? 0.7 : 1.4);
  }, []);

  const jumpFlow = useCallback((screen) => {
    const el = blockRefs.current[screen];
    if (!el) return;
    const stageH = stageRef.current && getComputedStyle(stageRef.current).position === 'sticky'
      ? stageRef.current.clientHeight : 0;
    scrollPageTo(window.scrollY + el.getBoundingClientRect().top - stageH - 12, 1.1);
  }, []);

  // Back to the overview: the top of the page, where the room is the hero.
  const exitPinned = useCallback(() => {
    const sec = sectionRef.current;
    if (!sec) return;
    scrollPageTo(window.scrollY + sec.getBoundingClientRect().top, 1.4);
  }, []);

  useEffect(() => {
    if (!pinned) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && document.body.classList.contains('desk-docked') && !e.defaultPrevented) exitPinned();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pinned, exitPinned]);

  // The console's `cd projects` and friends.
  useEffect(() => {
    const onGoto = (e) => {
      const i = e.detail?.index ?? 0;
      if (pinned) jumpPinned(i, 0);
      else jumpFlow(i);
    };
    window.addEventListener('desk:goto', onGoto);
    return () => window.removeEventListener('desk:goto', onGoto);
  }, [pinned, jumpPinned, jumpFlow]);

  // Links into the desk: /?screen=<experience|projects|about>#desk sits down
  // at that monitor, /?project=<id>#desk at that project (also the way back
  // from a write-up). Read once; the layout can still switch to pinned after
  // hydration, which only reschedules the jump.
  const returnTo = useRef(undefined);
  useEffect(() => {
    if (returnTo.current === undefined) {
      const q = new URLSearchParams(location.search);
      const item = PROJECTS.findIndex((p) => p.id === q.get('project'));
      const screen = item >= 0 ? SCREEN_ORDER.indexOf('projects') : SCREEN_ORDER.indexOf(q.get('screen'));
      returnTo.current = screen >= 0 ? { screen, item: Math.max(0, item) } : null;
    }
    const to = returnTo.current;
    if (!to) return undefined;
    const t = setTimeout(() => {
      returnTo.current = null;
      if (pinned) jumpPinned(to.screen, to.item, true);
      else {
        setFlowItems((prev) => prev.map((v, k) => (k === to.screen ? to.item : v)));
        jumpFlow(to.screen);
      }
    }, 500);
    return () => clearTimeout(t);
  }, [pinned, jumpPinned, jumpFlow]);

  // And the other way: the address follows the monitor you are at, so a
  // copied link opens there; back in the overview it is the bare home page.
  // Replace, never push.
  const wroteUrl = useRef(false);
  useEffect(() => {
    if (returnTo.current !== null) return;
    let q = '';
    if (active >= 0) {
      const id = SCREEN_ORDER[active];
      const item = (pinned ? scrollItems : flowItems)[active];
      q = id === 'projects' ? `?project=${PROJECTS[item]?.id ?? PROJECTS[0].id}` : `?screen=${id}`;
    } else if (!wroteUrl.current) return;
    wroteUrl.current = active >= 0;
    const url = q ? `${location.pathname}${q}#desk` : location.pathname;
    if (url !== location.pathname + location.search + location.hash) {
      try { history.replaceState(history.state, '', url); } catch { /* Safari caps the rate; the next change writes it */ }
    }
  }, [active, pinned, scrollItems, flowItems]);

  // Left and right arrows walk the monitors while the desk fills the view,
  // unless focus is somewhere that owns the arrows (a tab rail, a field).
  const activeRef = useRef(active);
  useEffect(() => { activeRef.current = active; }, [active]);
  useEffect(() => {
    const onKey = (e) => {
      if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.defaultPrevented) return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.target.closest?.('input, textarea, select, [contenteditable="true"], [role="tablist"], [role="slider"], [role="dialog"], [aria-modal]')) return;
      const sec = sectionRef.current;
      const r = sec?.getBoundingClientRect();
      const mid = window.innerHeight / 2;
      if (!r || r.top > mid || r.bottom < mid) return;
      const n = SCREEN_ORDER.length;
      let cur = activeRef.current;
      if (!pinned) {
        // In flow, the monitor is whichever block has reached the middle.
        cur = -1;
        blockRefs.current.forEach((el, i) => { if (el && el.getBoundingClientRect().top <= mid) cur = i; });
      }
      const next = e.key === 'ArrowRight' ? (cur < 0 ? 0 : cur + 1) : (cur < 0 ? n - 1 : cur - 1);
      if (next < 0 || next >= n) return;
      e.preventDefault();
      if (pinned) jumpPinned(next, 0);
      else jumpFlow(next);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pinned, jumpPinned, jumpFlow]);

  // Which projects people open on the desk: the explicit picks, not the scroll.
  const picked = (screen, n) => {
    if (SCREEN_ORDER[screen] === 'projects') track('project', { id: PROJECTS[n].id, where: 'desk' });
  };

  const deskApi = useMemo(() => SCREEN_ORDER.map((_, i) => ({
    index: i,
    exit: exitPinned,
    jump: (n) => jumpPinned(n, 0),
  })), [exitPinned, jumpPinned]);

  const onJump = (i) => (pinned ? jumpPinned(i, active === i ? scrollItems[i] : 0) : jumpFlow(i));

  const live = mode === 'pinned' || mode === 'compact';
  const scene = mode !== 'boot' && mode !== 'flat';
  const stage = (
    <div className="desk__stage" ref={stageRef}>
      {live && <Switcher active={active} items={scrollItems} showCount={pinned} onJump={onJump} />}
      {/* The still of this view, by day or by night in Mumbai: desk.css picks
          it from <html data-mumbai>, which the head script sets before the
          first paint, so the right one is the first one. */}
      <div className="desk__poster" aria-hidden="true" data-gone={screenEls ? true : undefined}>
        <i className="desk__room" />
        <i className="desk__neon" />
      </div>
      {sceneReady && <RoomScene key={mode} mode={mode} frameRef={frameRef} onScreens={setScreenEls} onFail={onFail} onWall={onWall} />}
      <div className="desk__fade" ref={fadeRef} aria-hidden="true" />
      {scene && <WallHint wall={wall} />}
      {scene && <WallPanel id={wall.open} onClose={closeWall} />}
      {scene && <DeskTag id={wall.focus} onClose={closeWall} />}
      {live && <DeskKeys />}
    </div>
  );

  return (
    <section
      id="desk"
      ref={sectionRef}
      className={`desk desk--${mode}`}
      data-band="dark"
      aria-label="The desk"
      // Pinned, the section is this many screens tall (desk.css).
      style={{ '--desk-screens': (TL.total + 1).toFixed(2) }}
    >
      {stage}
      <DeskHero />

      {!pinned && (
        <div className="desk__flow">
          {SCREEN_ORDER.map((id, i) => {
            const Screen = SCREEN_COMPONENTS[id];
            return (
              <div key={id} className="desk__block" ref={(el) => { blockRefs.current[i] = el; }}>
                <Screen
                  variant="flow"
                  activeIndex={flowItems[i]}
                  onSelect={(n) => { picked(i, n); setFlowItems((prev) => prev.map((v, k) => (k === i ? n : v))); }}
                />
              </div>
            );
          })}
        </div>
      )}

      {/* The same screens on the 3D monitors. Only the docked one is live;
          the rest are inert and covered by a click target that flies to them. */}
      {mode !== 'flat' && screenEls && SCREEN_ORDER.map((id, i) => {
        const Screen = SCREEN_COMPONENTS[id];
        const live = pinned && active === i;
        const items = pinned ? scrollItems : flowItems;
        // Overview: every monitor plays its photo reel. The one you sit at
        // fades the reel away to show its app (compact: the one being read).
        const showApp = pinned ? live : active === i;
        return createPortal(
          <>
            <div className="desk-screen__content" inert={!live} aria-hidden={live ? undefined : 'true'} data-awake={showApp || undefined}>
              <DeskContext.Provider value={pinned ? deskApi[i] : null}>
                {/* Remounts on wake, so the figures count up and the panel
                    enters again each time you sit down at this monitor. */}
                <Screen
                  key={showApp ? 'awake' : 'asleep'}
                  variant="monitor"
                  activeIndex={items[i]}
                  onSelect={(n) => { picked(i, n); jumpPinned(i, n, true); }}
                />
              </DeskContext.Provider>
            </div>
            {near && <PhotoReel kind={REELS[i]} hidden={showApp} screen={SCREENS[id]} />}
            {!live && (
              <button
                type="button"
                className="desk-screen__shield"
                tabIndex={-1}
                aria-hidden="true"
                onClick={() => (pinned ? jumpPinned(i, 0) : jumpFlow(i))}
              />
            )}
          </>,
          screenEls[id],
          id,
        );
      })}
    </section>
  );
}
