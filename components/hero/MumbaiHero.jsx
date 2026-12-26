'use client';

// The live Mumbai scene behind the hero, the four things in it you can open,
// and the story each one tells. The page opens on a picture of the scene
// (HeroStill.jsx) and strings the bridge while the 3D engine loads; the live
// scene then fades in over it, in the same place. Without WebGL the picture stays. Each story replaces the hero's text with
// a caption that reads itself aloud on request, a beat at a time.

import { useCallback, useEffect, useRef, useState } from 'react';
import { HERO_SCENE } from '@/lib/content';
import { askWebGL2 } from '@/lib/webgl';
import { mumbaiNow } from './live';
import HeroStill from './HeroStill';
import './hero.css';

const STORIES = HERO_SCENE.stories;
const BY_ID = Object.fromEntries(STORIES.map((s) => [s.id, s]));

// Read aloud as written for the eye, the way a person would say it.
const SAY = [[/°C/g, ' degrees'], [/AES-256-GCM/g, 'A E S 256'], [/LoRa/g, 'Lora'], [/ARFL/g, 'A R F L'], [/LSTM/g, 'L S T M'], [/HackX/g, 'Hack X'], [/ESP32-S3/g, 'E S P 32 S 3'], [/ hPa/g, ' hectopascal']];
const spoken = (t) => SAY.reduce((s, [a, b]) => s.replace(a, b), t);
// Time to read the caption, and to look over the figures and labels with it.
const readMs = (b) => Math.max(5200, b.say.split(/\s+/).length * 290 + 2200 + ((b.facts?.length ?? 0) + (b.labels?.length ?? 0)) * 900);

function pickVoice() {
  const vs = window.speechSynthesis?.getVoices() ?? [];
  return vs.find((v) => v.lang === 'en-IN') ?? vs.find((v) => v.lang === 'en-GB') ?? vs.find((v) => v.lang?.startsWith('en')) ?? null;
}

export default function MumbaiHero() {
  const rootRef = useRef(null), canvasRef = useRef(null), veilRef = useRef(null), titleRef = useRef(null);
  const markerEls = useRef({}), engineRef = useRef(null), openerRef = useRef(null), handlers = useRef({});
  const [ready, setReady] = useState(false);
  const [hover, setHover] = useState(null);
  const [open, setOpen] = useState(null);
  const [beat, setBeat] = useState(0);
  const [held, setHeld] = useState(false);
  const [voice, setVoice] = useState(false);
  const [small, setSmall] = useState(false); // the panel folded down to its title, to watch the scene
  const [canSpeak, setCanSpeak] = useState(false);
  // What the receiver last refused, and how many flipped bits it has refused in all.
  const [refused, setRefused] = useState({ count: 504, kind: null });
  const [reduced, setReduced] = useState(false);

  const story = open ? BY_ID[open] : null;
  const beats = story?.beats ?? [];
  const b = beats[beat];
  const last = beat === beats.length - 1;

  const openStory = useCallback((id, at = 0) => {
    // Back to whatever opened it; a click on the scene itself goes back to that thing's marker.
    const el = document.activeElement;
    openerRef.current = el instanceof HTMLElement && el !== document.body ? el : markerEls.current[id] ?? null;
    setOpen(id); setBeat(at); setRefused((r) => ({ ...r, kind: null }));
  }, []);
  const close = useCallback(() => {
    window.speechSynthesis?.cancel();
    setOpen(null); setBeat(0);
    const back = openerRef.current;
    // The marker is hidden until the camera is home: try until it takes the focus, unless something else has it.
    let tries = 0;
    const give = () => {
      if (!back?.isConnected || document.activeElement !== document.body) return;
      back.focus({ preventScroll: true });
      if (document.activeElement !== back && ++tries < 60) setTimeout(give, 100);
    };
    requestAnimationFrame(give);
  }, []);
  useEffect(() => { handlers.current = { openStory }; }, [openStory]);

  // The engine: fetched at once, started in the first quiet moment after the paint.
  useEffect(() => {
    let cancelled = false, engine = null, start = 0;
    const idle = (fn) => ('requestIdleCallback' in window ? window.requestIdleCallback(fn, { timeout: 900 }) : setTimeout(fn, 100));
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const q = new URLSearchParams(window.location.search);
    const overrides = { at: q.get('at'), date: q.get('date'), weather: q.get('weather'), still: q.has('still') };
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const weak = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
    const tier = q.get('tier') ?? (coarse || weak ? 'low' : 'high');
    const data = mumbaiNow();

    const go = async () => {
      const [code] = await askWebGL2() ? await Promise.all([import('./engine'), new Promise((r) => { idle(r); })]) : [];
      if (cancelled) return;
      setReduced(mq.matches);
      setCanSpeak('speechSynthesis' in window);
      engine = await code?.createEngine({
        canvas: canvasRef.current, veil: veilRef.current, tier, reduced: mq.matches, overrides,
        // The last cable goes up before the water starts to move.
        onReady: async () => {
          const strung = rootRef.current?.querySelector('.hs-still').getAnimations({ subtree: true }) ?? [];
          await Promise.race([Promise.allSettled(strung.map((a) => a.finished)), new Promise((r) => setTimeout(r, 2500))]);
          if (!cancelled) setReady(true);
        },
        onPick: (id) => handlers.current.openStory?.(id),
        onHover: (id) => !cancelled && setHover(id),
        onRejected: (r) => !cancelled && setRefused(r),
        // The phone took the graphics chip away (it does, short of memory): back to the picture until it returns.
        onLost: () => { if (!cancelled) { setReady(false); setOpen(null); setBeat(0); rootRef.current?.setAttribute('data-still', ''); } },
      });
      if (!engine) { rootRef.current?.setAttribute('data-still', ''); return; }
      if (cancelled) { engine.destroy(); return; }
      engineRef.current = engine;
      engine.setMarkers(new Map(Object.entries(markerEls.current)));
      data.then((d) => d && !cancelled && engine.setWeather(d));
      const s = q.get('story');
      if (BY_ID[s]) handlers.current.openStory?.(s, Math.min(Number(q.get('beat')) || 0, BY_ID[s].beats.length - 1));
    };
    // In a task of its own, and on a phone after the page's own files.
    const soon = () => { start = setTimeout(go, 0); };
    if (tier === 'high' || document.readyState === 'complete') soon();
    else window.addEventListener('load', soon, { once: true });
    return () => {
      cancelled = true;
      clearTimeout(start);
      window.removeEventListener('load', soon);
      engine?.destroy();
      engineRef.current = null;
    };
  }, []);

  // The story drives the camera, and the hero's text steps aside for it.
  useEffect(() => {
    const hero = rootRef.current?.closest('.hero');
    if (open) hero?.setAttribute('data-story', open); else hero?.removeAttribute('data-story');
    engineRef.current?.story(open, b?.shot ?? null);
  }, [open, b?.shot]);
  useEffect(() => { if (open) titleRef.current?.focus({ preventScroll: true }); }, [open]);

  // Narration, if asked for: each beat is read as it comes up.
  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) return undefined;
    synth.cancel();
    if (!open || !voice || !b) return undefined;
    const u = new SpeechSynthesisUtterance(spoken(b.say));
    const v = pickVoice();
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-IN';
    u.onend = () => { if (!held && !reduced && !b.actions && !last) setBeat((i) => i + 1); };
    synth.speak(u);
    return () => { u.onend = null; synth.cancel(); };
  }, [open, beat, voice]); // eslint-disable-line react-hooks/exhaustive-deps

  // Without the voice, each beat moves on after a reading pause, unless held
  // (pointer or focus on the panel), waiting on its action, or the last one.
  const autoMs = b ? readMs(b) : 0;
  const auto = !!open && !voice && !held && !reduced && !last && !b?.actions;
  useEffect(() => {
    if (!auto) return undefined;
    const t = setTimeout(() => setBeat((i) => i + 1), autoMs);
    return () => clearTimeout(t);
  }, [auto, autoMs, beat]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close]);

  const next = () => (last ? close() : setBeat((i) => i + 1));
  const prev = () => setBeat((i) => Math.max(0, i - 1));
  const onPanelKey = (e) => {
    if (e.target.closest('button, a')) return;
    if (e.key === 'ArrowRight') next();
    if (e.key === 'ArrowLeft') prev();
  };
  const tamper = (kind) => engineRef.current?.tamper(kind);

  // This beat's labels, handed to the engine to keep beside what they name.
  const notesRef = useRef(null);
  useEffect(() => { engineRef.current?.setNotes([...notesRef.current?.children ?? []]); }, [open, beat, ready]);

  return (
    <div ref={rootRef} className="hs" data-ready={ready || undefined}>
      <HeroStill />
      <canvas ref={canvasRef} className="hs-canvas" aria-hidden="true" />
      <div ref={veilRef} className="hs-veil" aria-hidden="true" />

      <div className="hs-markers">
        {STORIES.map((s) => (
          <button
            key={s.id}
            ref={(el) => { markerEls.current[s.id] = el; }}
            type="button"
            className="hs-marker"
            data-hot={hover === s.id || undefined}
            style={{ '--hue': s.hue }}
            onClick={() => openStory(s.id)}
            aria-label={`${s.thing}: ${s.title}. Opens a story.`}
            tabIndex={ready && !open ? 0 : -1}
          >
            <span className="hs-dot" aria-hidden="true" />
            <span className="hs-tag" aria-hidden="true"><b>{s.thing}</b><span>{s.hover}</span></span>
          </button>
        ))}
      </div>

      {b?.labels && (
        <div className="hs-notes" ref={notesRef} key={`${open}-${beat}`} aria-hidden="true">
          {b.labels.map((l, i) => (
            <p key={l.at} className="hs-note" data-at={l.at} data-side={l.side} data-off="" style={{ '--n': i }}>
              <span><b>{l.name}</b>{l.note && <em>{l.note}</em>}</span>
            </p>
          ))}
        </div>
      )}

      {story && b && (
        <section
          className="hs-story"
          aria-labelledby="hs-title"
          style={{ '--hue': story.hue, '--read': `${autoMs}ms` }}
          data-auto={auto || undefined}
          data-small={small || undefined}
          onKeyDown={onPanelKey}
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHeld(false); }}
        >
          <div className="hs-head">
            <div>
              <p className="hs-kicker"><b>{story.title}</b> <span>{story.kicker}</span></p>
              <h2 id="hs-title" className="hs-title" ref={titleRef} tabIndex={-1}>{b.head}</h2>
            </div>
            <button type="button" className="hs-close hs-fold" onClick={() => setSmall((s) => !s)} aria-expanded={!small} aria-label={small ? 'Show the text' : 'Hide the text'}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <button type="button" className="hs-close" onClick={close} aria-label="Close the story">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            </button>
          </div>

          <p className="hs-say" key={`${open}-${beat}`} aria-live="polite">
            {b.say.split(' ').map((w, i) => <span key={i} style={{ '--i': i }}>{w} </span>)}
          </p>

          {b.facts && (
            <dl className="hs-facts" key={`f-${open}-${beat}`}>
              {b.facts.map(([value, what]) => <div key={what}><dt>{value}</dt><dd>{what}</dd></div>)}
            </dl>
          )}

          {b.actions && (
            <div className="hs-action">
              {b.actions.map((x, i) => (
                <button key={x.id} type="button" className={i ? 'hs-btn hs-act' : 'btn btn-primary hs-act'} onClick={() => tamper(x.id)}>{x.label}</button>
              ))}
              <p className="hs-count" aria-live="polite">
                {refused.kind === 'replay'
                  ? <><b>Refused.</b> Its counter is no newer than the last packet accepted.</>
                  : <><b>{refused.count}</b> of {refused.count} flipped bits caught</>}
              </p>
            </div>
          )}

          <div className="hs-nav">
            <button type="button" className="hs-btn hs-btn--icon" onClick={prev} disabled={beat === 0} aria-label="Back">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 6l-6 6 6 6" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <ol className="hs-steps" aria-label="Parts of the story">
              {beats.map((x, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => setBeat(i)}
                    aria-label={`Part ${i + 1} of ${beats.length}: ${x.head}`}
                    title={x.head}
                    aria-current={i === beat ? 'step' : undefined}
                    data-done={i < beat || undefined}
                  />
                </li>
              ))}
            </ol>
            {canSpeak && (
              <button type="button" className="hs-btn hs-btn--icon hs-voice" aria-pressed={voice} aria-label="Read it to me" title="Read it to me" onClick={() => setVoice((v) => !v)}>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />{voice && <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" />}</svg>
              </button>
            )}
            <button type="button" className="hs-btn hs-btn--next" onClick={next}>{last ? 'Done' : 'Next'}</button>
          </div>
          {last && <a className="text-link hs-more" href={story.link.href} onClick={close}>{story.link.label}</a>}
        </section>
      )}
    </div>
  );
}
