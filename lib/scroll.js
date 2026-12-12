// Small helpers around the page-wide Lenis instance (window.__lenis, created in
// components/effects/SmoothScroll.jsx). They fall back to native scrolling if
// Lenis is not there yet.

let locks = 0;

/** Stop page scroll (overlays: menu, lightbox). Calls nest. */
export function lockScroll() {
  locks += 1;
  if (locks > 1) return;
  window.__lenis?.stop();
  document.documentElement.classList.add('scroll-locked');
}

export function unlockScroll() {
  locks = Math.max(0, locks - 1);
  if (locks > 0) return;
  document.documentElement.classList.remove('scroll-locked');
  window.__lenis?.start();
}

// True when scrolling from here to y would pass over the desk's pinned track
// (more than a screen of it), where the camera moves between the monitors.
function crossesDesk(y) {
  const desk = document.getElementById('desk');
  if (!desk) return false;
  const top = desk.getBoundingClientRect().top + window.scrollY;
  const end = top + desk.offsetHeight - window.innerHeight;
  const lo = Math.min(window.scrollY, y), hi = Math.max(window.scrollY, y);
  return Math.min(hi, end) - Math.max(lo, top) > window.innerHeight;
}

/** Scroll to an in-page target such as "#research". Returns false if it is missing. */
export function scrollToHash(hash) {
  const el = hash === '#' || hash === '#top' ? document.body : document.querySelector(hash);
  if (!el) {
    // Off the home page (the 404), the sections live on the one page. A full
    // load is intended: the hash then scrolls on arrival.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (window.location.pathname !== '/') { window.location.href = `/${hash}`; return true; }
    return false;
  }
  const lenis = window.__lenis;
  const target = el === document.body ? 0 : el;
  if (crossesDesk(target === 0 ? 0 : el.getBoundingClientRect().top + window.scrollY)) {
    // A smooth scroll here would play the desk's whole camera tour on the way.
    // Cut instead, with a short crossfade where the browser has one.
    const jump = () => (lenis ? lenis.scrollTo(target, { immediate: true, force: true }) : el.scrollIntoView());
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (document.startViewTransition && !calm) document.startViewTransition(jump);
    else jump();
  } else if (lenis) {
    // Lenis ignores CSS scroll-margin-top; pass it on, so a target clears the top bar.
    const margin = target === 0 ? 0 : parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
    lenis.scrollTo(target, { force: true, offset: -margin });
  } else {
    el.scrollIntoView();
  }
  // The top of the page is the bare address; anywhere else keeps its hash.
  if (el === document.body) history.replaceState(null, '', location.pathname);
  else history.replaceState(null, '', hash);
  // Move keyboard focus with the scroll so Tab continues from the section.
  if (el !== document.body) {
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
  }
  return true;
}
