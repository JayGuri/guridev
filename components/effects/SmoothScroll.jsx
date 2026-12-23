'use client';

import { useEffect } from 'react';
import Lenis from 'lenis';
import { scrollToHash } from '@/lib/scroll';

// One Lenis instance for the page, exposed as window.__lenis. It runs its own
// frame loop (autoRaf).
export default function SmoothScroll() {
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Reduced motion keeps the instance (other code calls window.__lenis) but
    // drops the smoothing, and programmatic scrolls jump instead of gliding.
    const lenis = new Lenis({
      smoothWheel: !reduce,
      lerp: 0.18, // enough to round off a wheel's steps; at 0.1 the page trailed the hand by half a second
      anchors: false,
      autoRaf: true,
    });
    if (reduce) {
      const scrollTo = lenis.scrollTo.bind(lenis);
      lenis.scrollTo = (target, options) => scrollTo(target, { ...options, immediate: true });
    }
    window.__lenis = lenis;

    // Every in-page anchor goes through Lenis.
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest?.('a[href^="#"]');
      if (!a) return;
      if (scrollToHash(a.getAttribute('href'))) e.preventDefault();
    };
    document.addEventListener('click', onClick);

    return () => {
      document.removeEventListener('click', onClick);
      lenis.destroy();
      // Leaving for a /work page: drop any state class destroy() left behind.
      document.documentElement.classList.remove('lenis', 'lenis-smooth', 'lenis-stopped', 'lenis-scrolling');
      window.__lenis = null;
    };
  }, []);

  return null;
}
