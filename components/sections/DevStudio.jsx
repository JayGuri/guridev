'use client';

// The desk section. Decides the layout, reads scroll, and puts the three
// screens either on the 3D monitors (portals into RoomScene's DOM screens) or
// in normal document flow.
//
//   pinned   desktop: full-viewport sticky stage, scroll flies the camera
//   pocket   phones, tablets and narrow windows: the same room full screen, swiped to look
//            round; scroll sits down at each monitor. The monitors are pictures in the
//            scene, with a card under them and the rest on a sheet (PocketDesk): as three
//            live pages they took enough memory for a phone to kill the page
//   compact  the same devices with reduced motion, or where the room could not stay up: a
//            picture of the desk, screens in flow
//   still    reduced motion: one static frame of the desk, screens in flow
//   flat     no WebGL (and the server render): screens in flow only

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';
import { track } from '@vercel/analytics';
import { SCREENS, SCREEN_ORDER, EXPERIENCE, PROJECTS, ABOUT, DESK } from '@/lib/content';
import { useReducedMotion } from '@/lib/useReducedMotion';
import { useInView } from '@/lib/useInView';
import { askWebGL2, maybeWebGL2 } from '@/lib/webgl';
import { BEATS, buildTimeline, sample, unitsFor } from '@/components/desk/choreography';
import PocketDesk from '@/components/desk/PocketDesk';
import ExperienceScreen from '@/components/desk/screens/ExperienceScreen';
import ProjectsScreen from '@/components/desk/screens/ProjectsScreen';
import AboutScreen from '@/components/desk/screens/AboutScreen';
import { DeskContext } from '@/components/desk/deskContext';
import { mumbaiHour, mumbaiClock, daylight } from '@/lib/mumbai';
import '@/components/desk/desk.css';
// The stage's buttons and hint are styled here too, so it cannot wait for WallPanel.
import '@/components/desk/wall.css';

const RoomScene = dynamic(() => import('@/components/effects/RoomScene'), { ssr: false });
// The first two bring the photo manifest with them: fetched with the scene, not with the page.
const PhotoReel = dynamic(() => import('@/components/desk/PhotoReel'), { ssr: false });
const DeskTag = dynamic(() => import('@/components/desk/DeskTag'), { ssr: false });
const WallPanel = dynamic(() => import('@/components/desk/WallPanel'), { ssr: false });

const SCREEN_COMPONENTS = { experience: ExperienceScreen, projects: ProjectsScreen, about: AboutScreen };
const COUNTS = [EXPERIENCE.length, PROJECTS.length, ABOUT.length];
const PINNED_TL = buildTimeline(COUNTS);
const POCKET_TL = buildTimeline(COUNTS, { ...BEATS, perItem: 0.2 }); // a thumb covers more ground than a wheel
const IDLE = { w: [0, 0, 0], lift: 0 };
const NO_ITEMS = [0, 0, 0];
const REELS = ['columns', 'work', 'strip'];
// Keys that move the page, so count as heading for the desk.
const SCROLL_KEYS = new Set(['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'PageDown', 'PageUp', ' ', 'Home', 'End']);

// Set while the room runs on a phone. Still there when the page starts, it means the
// phone killed the page under it: that visit gets the picture and the cards instead.
const MARK = 'desk-live';
let died;
const mark = (on) => {
  try { if (on) sessionStorage.setItem(MARK, '1'); else sessionStorage.removeItem(MARK); } catch { /* private mode */ }
};
function diedHere() {
  if (died === undefined) {
    try { died = sessionStorage.getItem(MARK) === '1'; } catch { died = false; }
  }
  return died;
}

// ─── Layout: which mode fits this device ────────────────────────
function subscribeLayout(cb) {
  window.addEventListener('resize', cb);
  askWebGL2().then((yes) => { if (!yes) cb(); });
  return () => window.removeEventListener('resize', cb);
}
function getLayout() {
  if (!maybeWebGL2()) return 'flat';
  const w = window.innerWidth, h = window.innerHeight;
  // Under 1200px the monitors' text is too small to read (and it is mostly a tablet on
  // its side): the pocket desk brings each one close and puts its text on a sheet.
  if (w >= 1200 && w / h >= 1.2) return 'pinned';
  return diedHere() ? 'compact' : 'pocket';
}
const getServerLayout = () => 'flat';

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

function Intro({ innerRef, pinned, pocket }) {
  const note = useMumbaiNote();
  return (
    <div className="desk-intro" ref={innerRef}>
      <h2 className="desk-intro__title" id="desk-title">The desk</h2>
      <p className="desk-intro__text">
        {pocket ? 'Swipe to look around. Tap anything, or scroll to sit down at each monitor.' : pinned
          ? 'Scroll to sit down at each monitor. Click anything in the room.'
          : 'Experience, projects and a bit about me, one screen each.'}
      </p>
      {pinned && <p className="desk-intro__time">{note}</p>}
    </div>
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
  const [losses, setLosses] = useState(0);   // times a phone took the graphics back
  const mode = failed || layout === 'flat' ? 'flat'
    : layout === 'pocket' ? (reduced || losses > 2 ? 'compact' : 'pocket')
      : reduced && layout === 'pinned' ? 'still' : layout;
  const pocket = mode === 'pocket';
  const pinned = mode === 'pinned' || pocket;   // scroll moves the camera
  const live = pinned || mode === 'still';      // the 3D room runs
  const TL = pocket ? POCKET_TL : PINNED_TL;

  // The page changes height with the layout. The smooth scroll would only measure it
  // again a moment later, and a jump made before then stopped short.
  useEffect(() => { window.__lenis?.resize(); }, [mode]);

  const sectionRef = useRef(null);
  // The monitors' photo reels load on the first scroll into the desk, not with the hero.
  const near = useInView(sectionRef, { once: true, margin: '0px 0px -12% 0px' });
  const stageRef   = useRef(null);
  const introRef   = useRef(null);
  const fadeRef    = useRef(null);
  const blockRefs  = useRef([]);
  const frameRef   = useRef(null);

  const [screenEls, setScreenEls] = useState(null);   // DOM screens handed up by RoomScene
  const [active, setActive]       = useState(-1);     // monitor the visitor is at
  const [scrollItems, setScrollItems] = useState(NO_ITEMS); // pinned: driven by scroll
  const [flowItems, setFlowItems]     = useState(NO_ITEMS); // flow: driven by clicks

  const onFail = useCallback(() => (pocket ? setLosses((n) => n + 1) : setFailed(true)), [pocket]);
  const [sheet, setSheet] = useState(false);  // pocket: a monitor is open to read
  const closeSheet = useCallback(() => setSheet(false), []);

  // three.js and the scene build are one long main-thread task (seconds on a
  // mid-range phone), so nobody pays for it until they are on their way to the
  // desk: once its top is a tenth of a screen into view, or on a desktop at the
  // first sign of a person (a mouse move, a scroll, a scrolling key). Until
  // then, and while it builds, the stage shows a still of the same view.
  // Shortcuts (Ctrl + K, ?) and anything done in the console or the menu are
  // not on the way to the desk: building then would stall what the person just
  // asked for (a write-up opened from the console waited seconds behind it).
  const [sceneReady, setSceneReady] = useState(false);
  useEffect(() => {
    if (!live || sceneReady) return undefined;
    let quiet = 0;
    const go = (e) => {
      if (e?.target?.closest?.('.con, .staggered-menu-wrapper')) return;
      if (e?.type === 'keydown' && (e.ctrlKey || e.metaKey || e.altKey || !SCROLL_KEYS.has(e.key))) return;
      // A pointer on the live hero may be on its way to one of its stories, and
      // a build under the flight stalls it: wait for the pointer to rest, with
      // no story open and no thing in the scene under it, long enough for the
      // camera to come home from a story just closed (under 3 s, from the lake).
      if (/^(pointer|touch)/.test(e?.type) && e.target?.closest?.('.hero')) {
        clearTimeout(quiet);
        quiet = setTimeout(() => { if (!document.querySelector('.hero[data-story], .hs-marker:hover')) setSceneReady(true); }, 3000);
        return;
      }
      setSceneReady(true);
    };
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) go(); }, { rootMargin: '0px 0px -10% 0px' });
    if (sectionRef.current) io.observe(sectionRef.current);
    const intent = pinned ? ['pointermove', 'wheel', 'keydown', 'pointerdown', 'touchstart'] : [];
    intent.forEach((ev) => window.addEventListener(ev, go, { passive: true }));
    return () => { clearTimeout(quiet); io.disconnect(); intent.forEach((ev) => window.removeEventListener(ev, go)); };
  }, [live, pinned, sceneReady]);

  // A phone gives the room back once it is a screen and a half away; coming back builds
  // it again, under its picture.
  useEffect(() => {
    if (!pocket || !sceneReady) return undefined;
    const io = new IntersectionObserver(([e]) => { if (!e.isIntersecting) setSceneReady(false); }, { rootMargin: '150% 0px' });
    io.observe(sectionRef.current);
    return () => io.disconnect();
  }, [pocket, sceneReady]);

  useEffect(() => {
    if (!pocket || !sceneReady) return undefined;
    // A page put away and then dropped by the phone did not die of the desk.
    const onSight = () => mark(!document.hidden);
    const onLeave = () => mark(false);
    onSight();
    document.addEventListener('visibilitychange', onSight);
    window.addEventListener('pagehide', onLeave);
    return () => { onLeave(); document.removeEventListener('visibilitychange', onSight); window.removeEventListener('pagehide', onLeave); };
  }, [pocket, sceneReady]);

  // The still matches the lamp: day or night in Mumbai.
  const [night, setNight] = useState(true);
  useEffect(() => {
    const check = () => setNight(daylight(mumbaiHour()) <= 0.5);
    check();
  }, []);
  const poster = `/photos/desk/poster-${pocket ? 'pocket' : 'pinned'}-${night ? 'night' : 'day'}.webp`;

  // The wall: hover names a thing, a click flies to it, a second click opens
  // its panel (RoomScene reports all three through onWall).
  const [wall, setWall] = useState({ hover: null, focus: null, open: null });
  const sitRef = useRef(null);
  const onWall = useCallback(({ type, id, index }) => {
    if (type === 'sit') { sitRef.current?.(index); return; }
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
  // rect, and only touches React state when the monitor or item actually changes.
  useEffect(() => {
    let ro = null;
    if (pinned) {
      let lastKey = '';
      let lastIntro = -1, lastFade = -1, lastDocked = false, lastFocus = -2;
      // The section's page offset and height, measured only when something
      // resizes, so the per-frame read below never forces a layout.
      const geom = { top: 0, height: 0, stage: 0 };
      const measure = () => {
        const sec = sectionRef.current;
        if (!sec) return;
        const r = sec.getBoundingClientRect();
        geom.top = r.top + window.scrollY;
        geom.height = r.height;
        geom.stage = stageRef.current.clientHeight;
      };
      measure();
      ro = new ResizeObserver(measure);
      ro.observe(document.body);
      if (sectionRef.current) ro.observe(sectionRef.current);
      frameRef.current = () => {
        if (!sectionRef.current) return IDLE;
        const y = window.__lenis?.animatedScroll ?? window.scrollY;
        const span = geom.height - geom.stage;
        const s = sample(TL, span > 0 ? ((y - geom.top) / span) * TL.total : 0);

        const key = `${s.active}|${s.items.join()}`;
        if (key !== lastKey) {
          lastKey = key;
          setActive(s.active);
          setScrollItems(s.items);
        }
        if (Math.abs(s.intro - lastIntro) > 0.004 && introRef.current) {
          lastIntro = s.intro;
          introRef.current.style.opacity = s.intro;
          introRef.current.style.transform = `translate3d(0, ${(1 - s.intro) * -24}px, 0)`;
        }
        // The CSS 3D layer does not depth-sort reliably, so while one monitor
        // fills the view the other two DOM screens are hidden outright.
        const focus = s.w.findIndex((v) => v > 0.6);
        const els = screenElsRef.current;
        if (els && !pocket && focus !== lastFocus) {
          lastFocus = focus;
          SCREEN_ORDER.forEach((id, i) => {
            els[id].style.visibility = focus >= 0 && i !== focus ? 'hidden' : '';
          });
        }
        const docked = !pocket && Math.max(s.w[0], s.w[1], s.w[2]) > 0.9; // a phone keeps its header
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
    } else {
      frameRef.current = null;
    }
    return () => {
      ro?.disconnect();
      frameRef.current = null;
      document.body.classList.remove('desk-docked');
    };
  }, [pinned, pocket, TL]);

  const jumpPinned = useCallback((screen, item, quick) => {
    const sec = sectionRef.current;
    if (!sec) return;
    const r = sec.getBoundingClientRect();
    const y = window.scrollY + r.top + (unitsFor(TL, screen, item) / TL.total) * (r.height - stageRef.current.clientHeight);
    scrollPageTo(y, quick ? 0.7 : 1.4);
  }, [TL]);

  const jumpFlow = useCallback((screen) => {
    const el = blockRefs.current[screen];
    if (!el) return;
    scrollPageTo(window.scrollY + el.getBoundingClientRect().top - 84, 1.1); // clear of the header
  }, []);

  // Back to the overview: the hold before the camera first moves.
  const exitPinned = useCallback(() => {
    const sec = sectionRef.current;
    if (!sec) return;
    const r = sec.getBoundingClientRect();
    const y = window.scrollY + r.top + ((TL.segs[0].end * 0.5) / TL.total) * (r.height - stageRef.current.clientHeight);
    scrollPageTo(y, 1.4);
  }, [TL]);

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
  // copied link opens there. Replace, never push.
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
    const url = `${location.pathname}${q}#desk`;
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

  // A tap on a phone's monitor sits down at it; at it, opens it.
  useEffect(() => {
    sitRef.current = (i) => { if (activeRef.current === i) setSheet(true); else jumpPinned(i, 0); };
  }, [jumpPinned]);
  // Picked on the sheet: the page behind goes to the same place at once, so the monitor
  // above shows it and closing lands there.
  const pickOnSheet = (n) => {
    picked(active, n);
    const r = sectionRef.current.getBoundingClientRect();
    const y = window.scrollY + r.top + (unitsFor(TL, active, n) / TL.total) * (r.height - stageRef.current.clientHeight);
    if (window.__lenis) window.__lenis.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo(0, y);
  };
  // One thing on or back, by the card's arrows or a sideways swipe: past the last one, the next monitor.
  const step = (n) => {
    const to = n < 0 ? [active - 1, COUNTS[active - 1] - 1] : n >= COUNTS[active] ? [active + 1, 0] : [active, n];
    if (!COUNTS[to[0]]) return;
    picked(...to);
    jumpPinned(...to, true);
  };
  const swipeFrom = useRef(null);
  const swipe = pocket && active >= 0 && !sheet && !wall.focus ? {
    onPointerDown: (e) => { swipeFrom.current = e.clientX; },
    onPointerCancel: () => { swipeFrom.current = null; },
    onPointerUp: (e) => {
      const dx = swipeFrom.current === null ? 0 : e.clientX - swipeFrom.current;
      swipeFrom.current = null;
      if (Math.abs(dx) > 44) step(scrollItems[active] - Math.sign(dx));
    },
  } : null;
  const SheetScreen = pocket && active >= 0 ? SCREEN_COMPONENTS[SCREEN_ORDER[active]] : null;

  const onJump = (i) => (pinned ? jumpPinned(i, active === i ? scrollItems[i] : 0) : jumpFlow(i));

  const stage = mode !== 'flat' && (
    <div className="desk__stage" ref={stageRef} {...swipe}>
      {pinned && (
        <Switcher active={active} items={scrollItems} showCount onJump={onJump} />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="desk__poster" src={poster} alt="" aria-hidden="true" loading="lazy" decoding="async" />
      {live && sceneReady && <RoomScene key={`${mode}${losses}`} mode={mode} frameRef={frameRef} onScreens={setScreenEls} onFail={onFail} onWall={onWall} />}
      <div className="desk__fade" ref={fadeRef} aria-hidden="true" />
      {pinned && <Intro innerRef={introRef} pinned pocket={pocket} />}
      {pocket && (
        <PocketDesk
          stageRef={stageRef}
          active={active}
          item={active >= 0 ? scrollItems[active] : 0}
          count={active >= 0 ? COUNTS[active] : 0}
          onStep={step}
          onOpen={() => setSheet(true)}
          open={sheet && active >= 0}
          onClose={closeSheet}
        >
          {SheetScreen && <SheetScreen variant="flow" activeIndex={scrollItems[active]} onSelect={pickOnSheet} />}
        </PocketDesk>
      )}
      {live && !pocket && <WallHint wall={wall} />}
      {screenEls && <WallPanel id={wall.open} onClose={closeWall} />}
      {screenEls && <DeskTag id={wall.focus} onClose={closeWall} />}
      {pinned && <DeskKeys />}
    </div>
  );

  return (
    <section
      id="desk"
      ref={sectionRef}
      className={`desk desk--${mode}`}
      data-band="dark"
      aria-labelledby="desk-title"
      style={pinned ? { height: `calc(${(TL.total + 1).toFixed(2)} * 100svh)` } : undefined}
    >
      {stage}

      {!pinned && (
        <div className="desk__flow">
          <Intro />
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
      {live && !pocket && screenEls && SCREEN_ORDER.map((id, i) => {
        const Screen = SCREEN_COMPONENTS[id];
        const docked = pinned && active === i;
        const items = pinned ? scrollItems : flowItems;
        // Overview: every monitor plays its photo reel. The one you sit at
        // fades the reel away to show its app.
        const showApp = docked;
        return createPortal(
          <>
            <div className="desk-screen__content" inert={!docked} aria-hidden={docked ? undefined : 'true'} data-awake={showApp || undefined}>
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
            {!docked && (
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
