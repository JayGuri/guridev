'use client';

// The console: drops from the top on Ctrl + K / Cmd + K (or Ctrl + `, or the
// button in the header), on every page. It is also the site's search: a line
// that is not a command searches the site. Commands live in lib/commands.js;
// this file is only the terminal around them.

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { track } from '@vercel/analytics';
import { run, complete, ghSummary, GH_USER, COMMANDS } from '@/lib/commands';
import { SCREEN_ORDER } from '@/lib/content';
import { PHOTOS, photoSrc } from '@/lib/photography';
import { lockScroll, unlockScroll, scrollToHash } from '@/lib/scroll';
import { setTheme, currentTheme } from '@/lib/theme';
import './console.css';

export const CONSOLE_EVENT = 'jg:console';
const GREETING = [
  { s: 'Jay’s console. Type anything to search the site, or help for every command.', k: 'dim' },
  { s: 'The commands above run with one click.', k: 'dim' },
];
// One click runs these, so nobody has to know the commands to start.
const QUICK = ['help', 'projects', 'experience', 'timeline', 'whoami --long', 'skills', 'timer', 'ascii'];

// A photograph as letters: shrink it to one pixel a character (characters are
// about twice as tall as wide, so half the rows), then brightness picks the glyph.
const RAMP = ' .:-=+*#%@';
async function asciiLines(photo) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = photoSrc(photo, 'f_jpg,q_70,w_240,c_limit');
  await img.decode();
  const cols = window.innerWidth < 700 ? 40 : 76;
  const rows = Math.round(cols * (img.naturalHeight / img.naturalWidth) * 0.5);
  const c = document.createElement('canvas');
  c.width = cols;
  c.height = rows;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, cols, rows);
  const d = g.getImageData(0, 0, cols, rows).data;
  const out = [];
  for (let y = 0; y < rows; y++) {
    let row = '';
    for (let x = 0; x < cols; x++) {
      const i = (y * cols + x) * 4;
      const lum = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
      row += RAMP[Math.min(RAMP.length - 1, Math.floor(lum * RAMP.length))];
    }
    out.push({ s: row, k: 'ascii' });
  }
  return out;
}

const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform);
const noSub = () => () => {};

let uid = 0;
const withIds = (lines) => lines.map((l) => ({ ...l, id: ++uid }));

function Prompt() {
  return (
    <span className="con-prompt" aria-hidden="true">
      <b className="con-user">jay@guri</b>
      <b className="con-path">~</b>
      <b className="con-sign">$</b>
    </span>
  );
}

export function ConsoleButton({ label = 'Console' }) {
  const mac = useSyncExternalStore(noSub, isMac, () => false);
  const keys = mac ? '⌘ K' : 'Ctrl K';
  return (
    <button
      type="button"
      className="con-open"
      title={`Console and search (${keys})`}
      onClick={() => window.dispatchEvent(new Event(CONSOLE_EVENT))}
    >
      <span>{label}</span>
      <kbd>{keys}</kbd>
    </button>
  );
}

export default function Console() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState(() => withIds(GREETING));
  const [input, setInput] = useState('');
  const history = useRef([]);
  const histAt = useRef(-1);
  const inputRef = useRef(null);
  const outRef = useRef(null);
  const returnTo = useRef(null);
  // The cubing timer: null when away, else { start, best }.
  const [timer, setTimer] = useState(null);
  const [now, setNow] = useState(0);

  const toggle = useCallback((want) => setOpen((o) => (typeof want === 'boolean' ? want : !o)), []);

  // Ctrl + K, Cmd + K or Ctrl + ` from anywhere, and the header button's event.
  useEffect(() => {
    const onKey = (e) => {
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (k === 'k' || e.code === 'Backquote' || k === '`')) {
        e.preventDefault();
        toggle();
      }
    };
    const onEvent = () => toggle();
    window.addEventListener('keydown', onKey);
    window.addEventListener(CONSOLE_EVENT, onEvent);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener(CONSOLE_EVENT, onEvent);
    };
  }, [toggle]);

  useEffect(() => {
    if (!open) return undefined;
    returnTo.current = document.activeElement;
    lockScroll();
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    return () => {
      cancelAnimationFrame(id);
      unlockScroll();
      if (returnTo.current?.isConnected) returnTo.current.focus?.({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    const out = outRef.current;
    if (out) out.scrollTop = out.scrollHeight;
  }, [lines, timer]);

  // The running clock repaints each frame, and only while it runs.
  useEffect(() => {
    if (!timer?.start) return undefined;
    let id;
    const tick = () => { setNow(performance.now()); id = requestAnimationFrame(tick); };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [timer]);

  const say = (out) => setLines((prev) => [...prev, ...withIds(out)]);

  const pressTimer = () => {
    if (!timer) return;
    if (!timer.start) { setNow(performance.now()); setTimer({ ...timer, start: performance.now() }); return; }
    const ms = performance.now() - timer.start;
    const best = Math.min(timer.best ?? Infinity, ms);
    say([{ s: `${(ms / 1000).toFixed(2)} s${best === ms && timer.best ? ', your best so far' : ''}`, k: 'gold' }, { s: 'Space for another solve, Esc to put the timer away.', k: 'dim' }]);
    setTimer({ start: null, best });
  };

  const perform = (action) => {
    if (!action) return;
    if (action.type === 'run') { exec(action.line); return; }
    if (action.type === 'clear') { setLines([]); return; }
    if (action.type === 'theme') { setTheme(action.value); return; }
    if (action.type === 'copy') { navigator.clipboard?.writeText(action.text).catch(() => {}); return; }
    if (action.type === 'timer') { setTimer((t) => t ?? { start: null, best: null }); return; }
    if (action.type === 'ascii') {
      asciiLines(action.photo)
        .then((out) => [...out, { s: `${action.photo.title}. Run ascii again for another.`, k: 'dim' }])
        .catch(() => [{ s: 'That photograph would not load. Try ascii again.', k: 'err' }])
        .then(say);
      return;
    }
    if (action.type === 'close') { toggle(false); return; }
    if (action.type === 'github') {
      // Unauthenticated and from the visitor's browser: GitHub allows 60 an hour.
      fetch(`https://api.github.com/users/${GH_USER}/events/public?per_page=50`, { headers: { Accept: 'application/vnd.github+json' } })
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((events) => ghSummary(events))
        .catch(() => [{ s: 'GitHub did not answer. open github to see it there.', k: 'err' }])
        .then(say);
      return;
    }
    if (action.type === 'open') {
      if (action.url.startsWith('mailto:')) window.location.assign(action.url);
      else window.open(action.url, '_blank', 'noopener,noreferrer');
      return;
    }
    // Navigation: close first so the page is free to move.
    toggle(false);
    setTimeout(() => {
      if (action.type === 'scroll') scrollToHash(action.hash);
      if (action.type === 'page') router.push(action.url);
      // Off the home page the desk is not here: go to it, at that monitor.
      if (action.type === 'monitor') {
        if (document.getElementById('desk')) window.dispatchEvent(new CustomEvent('desk:goto', { detail: { index: action.index } }));
        else router.push(`/?screen=${SCREEN_ORDER[action.index]}#desk`);
      }
    }, 280);
  };

  const exec = (raw) => {
    histAt.current = -1;
    if (raw.trim()) history.current.push(raw.trim());
    const res = run(raw, { history: history.current, photos: PHOTOS, mac: isMac(), theme: currentTheme() });
    setLines((prev) => [...prev, ...withIds([{ s: raw, k: 'cmd' }, ...res.lines])]);
    // Which commands get used. The command word only, never the rest of the line.
    const word = raw.trim().split(/\s+/)[0].toLowerCase();
    if (word) track('console', { command: COMMANDS.includes(word) ? word : 'search' });
    perform(res.action);
  };

  const submit = (e) => {
    e.preventDefault();
    const raw = input;
    setInput('');
    exec(raw);
  };

  const onKeyDown = (e) => {
    if (timer && e.key === 'Escape') { e.preventDefault(); setTimer(null); return; }
    if (timer && e.key === ' ' && !input) { e.preventDefault(); if (!e.repeat) pressTimer(); return; }
    if (e.key === 'Escape') { e.preventDefault(); toggle(false); return; }
    if (e.key === 'Tab') {
      e.preventDefault();
      const { line, options } = complete(input);
      setInput(line);
      if (options.length) setLines((prev) => [...prev, ...withIds([{ s: options.join('   '), k: 'dim' }])]);
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const h = history.current;
      if (!h.length) return;
      e.preventDefault();
      let at = histAt.current === -1 ? h.length : histAt.current;
      at = Math.min(h.length, Math.max(0, at + (e.key === 'ArrowUp' ? -1 : 1)));
      histAt.current = at === h.length ? -1 : at;
      setInput(at === h.length ? '' : h[at]);
      return;
    }
    if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); setLines([]); }
  };

  return (
    <div className="con" data-open={open || undefined}>
      <div className="con-scrim" onClick={() => toggle(false)} aria-hidden="true" />
      <div
        className="con-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Console"
        inert={!open}
        onMouseUp={() => { if (!window.getSelection()?.toString()) inputRef.current?.focus(); }}
      >
        <div className="con-bar">
          <span className="con-lights">
            <button type="button" className="con-light con-light--close" aria-label="Close the console" onClick={() => toggle(false)} />
            <i className="con-light con-light--min" aria-hidden="true" />
            <i className="con-light con-light--zoom" aria-hidden="true" />
          </span>
          <span className="con-title">jay@guri: ~</span>
          <span className="con-hint">Type to search, Esc closes</span>
        </div>
        <div className="con-quick" aria-label="Quick commands">
          {QUICK.map((q) => (
            <button key={q} type="button" className="con-chip" onClick={() => { exec(q); inputRef.current?.focus(); }}>
              {q}
            </button>
          ))}
        </div>

        <div className="con-out" ref={outRef} data-lenis-prevent aria-live="polite">
          {lines.map((l) => (
            l.k === 'link' ? (
              <button key={l.id} type="button" className="con-line con-line--link" onClick={() => perform(l.action)}>{l.s}</button>
            ) : (
              <div key={l.id} className={`con-line con-line--${l.k}`}>
                {l.k === 'cmd' ? <><Prompt />{l.s}</> : l.s || ' '}
              </div>
            )
          ))}
          {timer && (
            <button type="button" className="con-timer" data-running={timer.start ? true : undefined} onClick={() => { pressTimer(); inputRef.current?.focus(); }}>
              {timer.start ? ((now - timer.start) / 1000).toFixed(2) : 'Ready'}
              <span>{timer.start ? 'Space or tap to stop' : 'Space or tap to start'}</span>
            </button>
          )}
          <form className="con-form" onSubmit={submit}>
            <label htmlFor="con-input"><Prompt /><span className="sr-only">Command</span></label>
            <input
              id="con-input"
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck="false"
              placeholder={lines.length < 4 ? 'help, or a word to search for' : undefined}
              enterKeyHint="go"
            />
          </form>
        </div>
      </div>
    </div>
  );
}
