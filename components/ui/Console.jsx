'use client';

// The console: drops from the top on Ctrl + ` (or the >_ button in the header).
// Commands live in lib/commands.js; this file is only the terminal around them.

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { run, complete, ghSummary, GH_USER } from '@/lib/commands';
import { PHOTOS } from '@/lib/photography';
import { lockScroll, unlockScroll, scrollToHash } from '@/lib/scroll';
import './console.css';

export const CONSOLE_EVENT = 'jg:console';
const GREETING = [
  { s: 'Jay’s console. Type help for every command and what it does,', k: 'dim' },
  { s: 'or click one of the commands above to run it.', k: 'dim' },
];
// One click runs these, so nobody has to know the commands to start.
const QUICK = ['help', 'projects', 'experience', 'awards', 'whoami', 'scramble', 'email'];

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

export function ConsoleButton() {
  return (
    <button
      type="button"
      className="con-open"
      title="Console (Ctrl + `)"
      onClick={() => window.dispatchEvent(new Event(CONSOLE_EVENT))}
    >
      <span>Console</span>
      <kbd>Ctrl `</kbd>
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

  const toggle = useCallback((want) => setOpen((o) => (typeof want === 'boolean' ? want : !o)), []);

  // Ctrl + ` from anywhere, and the header button's event.
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey && (e.code === 'Backquote' || e.key === '`')) {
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
  }, [lines]);

  const perform = (action) => {
    if (!action) return;
    if (action.type === 'clear') { setLines([]); return; }
    if (action.type === 'close') { toggle(false); return; }
    if (action.type === 'github') {
      // Unauthenticated and from the visitor's browser: GitHub allows 60 an hour.
      fetch(`https://api.github.com/users/${GH_USER}/events/public?per_page=50`, { headers: { Accept: 'application/vnd.github+json' } })
        .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .then((events) => ghSummary(events))
        .catch(() => [{ s: 'GitHub did not answer. open github to see it there.', k: 'err' }])
        .then((out) => setLines((prev) => [...prev, ...withIds(out)]));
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
      if (action.type === 'monitor') window.dispatchEvent(new CustomEvent('desk:goto', { detail: { index: action.index } }));
    }, 280);
  };

  const exec = (raw) => {
    histAt.current = -1;
    if (raw.trim()) history.current.push(raw.trim());
    const res = run(raw, { history: history.current, photos: PHOTOS });
    setLines((prev) => [...prev, ...withIds([{ s: raw, k: 'cmd' }, ...res.lines])]);
    perform(res.action);
  };

  const submit = (e) => {
    e.preventDefault();
    const raw = input;
    setInput('');
    exec(raw);
  };

  const onKeyDown = (e) => {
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
          <span className="con-hint">Tab completes, Esc closes</span>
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
            <div key={l.id} className={`con-line con-line--${l.k}`}>
              {l.k === 'cmd' ? <><Prompt />{l.s}</> : l.s || ' '}
            </div>
          ))}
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
              enterKeyHint="go"
            />
          </form>
        </div>
      </div>
    </div>
  );
}
