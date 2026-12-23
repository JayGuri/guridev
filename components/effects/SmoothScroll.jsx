'use client';

import { useEffect } from 'react';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { scrollToHash } from '@/lib/scroll';

gsap.registerPlugin(ScrollTrigger);

// One Lenis instance for the page, exposed as window.__lenis. It is driven by
// the GSAP ticker and feeds ScrollTrigger, so pinned / scrubbed sections stay
// in step with the smoothed scroll position.
export default function SmoothScroll() {
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Reduced motion keeps the instance (other code calls window.__lenis) but
    // drops the smoothing, and programmatic scrolls jump instead of gliding.
    const lenis = new Lenis({
      smoothWheel: !reduce,
      lerp: 0.18, // enough to round off a wheel's steps; at 0.1 the page trailed the hand by half a second
      anchors: false,
    });
    if (reduce) {
      const scrollTo = lenis.scrollTo.bind(lenis);
      lenis.scrollTo = (target, options) => scrollTo(target, { ...options, immediate: true });
    }
    window.__lenis = lenis;

    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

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
      gsap.ticker.remove(tick);
      lenis.destroy();
      // Leaving for a /work page: drop any state class destroy() left behind.
      document.documentElement.classList.remove('lenis', 'lenis-smooth', 'lenis-stopped', 'lenis-scrolling');
      window.__lenis = null;
    };
  }, []);

  return null;
}
