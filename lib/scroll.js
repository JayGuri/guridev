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
  if (lenis) {
    lenis.scrollTo(el === document.body ? 0 : el, { force: true });
  } else {
    el.scrollIntoView();
  }
  if (hash.length > 1) history.replaceState(null, '', hash);
  // Move keyboard focus with the scroll so Tab continues from the section.
  if (el !== document.body) {
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
  }
  return true;
}
