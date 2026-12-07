'use client';

import { useSyncExternalStore } from 'react';
import { THEME_EVENT, currentTheme, setTheme } from '@/lib/theme';

const subscribe = (cb) => {
  window.addEventListener(THEME_EVENT, cb);
  return () => window.removeEventListener(THEME_EVENT, cb);
};

// A switch: on is the light theme. The choice is remembered; `theme system`
// in the console forgets it.
export default function ThemeToggle({ className = '' }) {
  const light = useSyncExternalStore(subscribe, () => currentTheme() === 'light', () => false);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={light}
      className={`theme-toggle ${className}`}
      onClick={() => setTheme(light ? 'dark' : 'light')}
    >
      <span className="theme-toggle__track" aria-hidden="true"><span className="theme-toggle__dot" /></span>
      Light theme
    </button>
  );
}
