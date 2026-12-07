// Light or dark. The visitor's choice is kept in localStorage; with none, the
// system's setting is followed, live. <html data-theme> carries the result and
// globals.css turns it into color-scheme.

export const THEME_EVENT = 'jg:theme';
const KEY = 'theme';

// Runs in <head> before the first paint (app/layout.js), so there is no flash,
// and keeps following the system while no choice is stored.
export const THEME_SCRIPT = `(function(){var d=document.documentElement,m=matchMedia('(prefers-color-scheme: light)');function s(){var t;try{t=localStorage.getItem('${KEY}')}catch(e){}d.dataset.theme=t==='light'||t==='dark'?t:m.matches?'light':'dark'}s();m.addEventListener('change',function(){s();dispatchEvent(new Event('${THEME_EVENT}'))})})()`;

export const currentTheme = () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

// 'light', 'dark' or 'system' (forget the choice, follow the system again).
export function setTheme(t) {
  try {
    if (t === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, t);
  } catch { /* private mode: the choice lasts this page only */ }
  const sys = window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  document.documentElement.dataset.theme = t === 'system' ? sys : t;
  window.dispatchEvent(new Event(THEME_EVENT));
}
