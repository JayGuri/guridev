'use client';

// The console: drops from the top on Ctrl + K / Cmd + K (or Ctrl + `, or the
// button in the header), on every page. It is also the site's search: a line
// that is not a command searches the site. This file is its button and its
// shortcuts; the terminal is ConsolePanel.jsx, fetched when first wanted.

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import './console.css';

export const CONSOLE_EVENT = 'jg:console';

let panel;
const loadPanel = () => (panel ??= import('./ConsolePanel').catch((e) => { panel = undefined; throw e; }));
// On the way to the button: have the code there by the click.
const warm = () => { loadPanel().catch(() => {}); };

const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform);
const noSub = () => () => {};

export function ConsoleButton({ label = 'Console' }) {
  const mac = useSyncExternalStore(noSub, isMac, () => false);
  const keys = mac ? '⌘ K' : 'Ctrl K';
  return (
    <button
      type="button"
      className="con-open"
      title={`Console and search (${keys})`}
      onClick={() => window.dispatchEvent(new Event(CONSOLE_EVENT))}
      onPointerEnter={warm}
      onFocus={warm}
    >
      <span>{label}</span>
      <kbd>{keys}</kbd>
    </button>
  );
}

export default function Console() {
  const [open, setOpen] = useState(false);
  const [Panel, setPanel] = useState(null);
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

  // Presses before the code arrives count: they move `open`, which the panel
  // reads when it gets here.
  useEffect(() => {
    if (!open || Panel) return undefined;
    let gone = false;
    loadPanel().then(
      (m) => { if (!gone) setPanel(() => m.default); },
      () => { if (!gone) setOpen(false); },
    );
    // The panel hears Escape itself, once it is here.
    const onEsc = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onEsc);
    return () => { gone = true; window.removeEventListener('keydown', onEsc); };
  }, [open, Panel]);

  return Panel && <Panel wanted={open} toggle={toggle} />;
}
