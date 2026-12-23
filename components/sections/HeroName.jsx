'use client';

// The name in the hero. Each letter swells in weight and width as the cursor
// comes near, on Mona Sans's own variable axes (after React Bits' TextPressure).
// The letters still rise in on load (CSS, .hero-letter in sections.css).

import { useEffect, useRef } from 'react';

const REST = { wght: 640, wdth: 96 };
const PEAK = { wght: 900, wdth: 125 };

export default function HeroName({ name }) {
  const ref = useRef(null);
  const letters = Array.from(name);

  useEffect(() => {
    const h1 = ref.current;
    if (!h1 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    if (!window.matchMedia('(hover: hover)').matches) return undefined;
    const spans = [...h1.querySelectorAll('.hero-letter')];
    const pressure = spans.map(() => 0);
    const cur = { x: -1e4, y: -1e4 };
    let raf = 0;

    const tick = () => {
      raf = 0;
      // Read every position first, then write: no layout per letter.
      const radius = h1.getBoundingClientRect().width * 0.28;
      const rects = spans.map((s) => s.getBoundingClientRect());
      let moving = false;
      spans.forEach((s, i) => {
        const r = rects[i];
        const d = Math.hypot(cur.x - (r.left + r.width / 2), cur.y - (r.top + r.height / 2));
        const want = Math.max(0, 1 - d / radius);
        const p = pressure[i] + (want - pressure[i]) * 0.18;
        if (Math.abs(p - pressure[i]) > 0.002) moving = true;
        pressure[i] = p;
        const e = p * p * (3 - 2 * p);
        s.style.fontVariationSettings = `'wght' ${Math.round(REST.wght + (PEAK.wght - REST.wght) * e)}, 'wdth' ${(REST.wdth + (PEAK.wdth - REST.wdth) * e).toFixed(1)}`;
      });
      if (moving) raf = requestAnimationFrame(tick);
    };
    const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const onMove = (e) => { cur.x = e.clientX; cur.y = e.clientY; wake(); };
    const onLeave = () => { cur.x = -1e4; cur.y = -1e4; wake(); };

    // Listen only while the name is on screen: further down, every move of the
    // mouse would otherwise measure letters nobody can see.
    const listen = (on) => {
      const verb = on ? 'addEventListener' : 'removeEventListener';
      window[verb]('pointermove', onMove, { passive: true });
      document.documentElement[verb]('mouseleave', onLeave);
    };
    const io = new IntersectionObserver((entries) => listen(entries.at(-1).isIntersecting));
    io.observe(h1);
    return () => {
      io.disconnect();
      listen(false);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <h1 className="hero-name" aria-label={name} ref={ref}>
      {letters.map((ch, i) => (
        <span key={i} className="hero-letter-mask" aria-hidden="true">
          <span className="hero-letter" style={{ '--i': i }}>
            {ch === ' ' ? ' ' : ch}
          </span>
        </span>
      ))}
    </h1>
  );
}
