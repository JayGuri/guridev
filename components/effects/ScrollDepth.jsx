'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { track } from '@vercel/analytics';

// How far down a page people read: one event per quarter, once per visit to
// the page. The home page reports the sections reached instead (SectionName in
// ClientWrapper), since its pinned desk makes a percentage meaningless.
export default function ScrollDepth() {
  const path = usePathname();
  useEffect(() => {
    if (path === '/') return undefined;
    const seen = new Set();
    let raf = 0;
    const check = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? (window.scrollY / max) * 100 : 100;
      for (const q of [25, 50, 75, 100]) {
        if (pct >= q - 1 && !seen.has(q)) { seen.add(q); track('scroll', { path, depth: q }); }
      }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(check); };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, [path]);
  return null;
}
