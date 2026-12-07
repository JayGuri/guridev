'use client';

// Press ? anywhere (outside a text field) for every keyboard shortcut. A native
// <dialog>: it traps focus, closes on Esc and hands focus back by itself.
// No animation: it answers a key press.

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { SHORTCUTS, keyLabel } from '@/lib/shortcuts';
import './shortcuts.css';

export const SHORTCUTS_EVENT = 'jg:shortcuts';
const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform);
const noSub = () => () => {};
const typing = (el) => el?.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]');

export default function Shortcuts() {
  const ref = useRef(null);
  const mac = useSyncExternalStore(noSub, isMac, () => false);

  useEffect(() => {
    const toggle = () => {
      const d = ref.current;
      if (!d) return;
      if (d.open) d.close();
      else d.showModal();
    };
    const onKey = (e) => {
      if (e.key !== '?' || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener(SHORTCUTS_EVENT, toggle);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener(SHORTCUTS_EVENT, toggle);
    };
  }, []);

  return (
    // A click on the backdrop lands on the dialog itself, so it closes too.
    <dialog ref={ref} className="keys" aria-labelledby="keys-title" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
      <div className="keys-in">
        <header className="keys-head">
          <h2 id="keys-title">Keyboard shortcuts</h2>
          <form method="dialog"><button className="keys-close" aria-label="Close">Esc</button></form>
        </header>
        {SHORTCUTS.map(([group, list]) => (
          <section key={group} className="keys-group">
            <h3>{group}</h3>
            <dl>
              {list.map(([keys, what]) => (
                <div key={what} className="keys-row">
                  <dt>{keys.map((k) => <kbd key={k}>{keyLabel(k, mac)}</kbd>)}</dt>
                  <dd>{what}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </dialog>
  );
}
