'use client';

import { useEffect, useRef } from 'react';

// The hero's background: a field of dots. Dots near the cursor swell, brighten
// and lean away from it; every few seconds a green "check" sweeps across the
// field, the site's question in motion. Canvas 2D, about 2,000 dots.
// Static frame under reduced motion; paused off screen and in hidden tabs.
const GAP = 26;
const REACH = 190;
const SWEEP_EVERY = 7.5; // seconds

export default function HeroField({ className }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, dpr = 1, dots = [];
    let raf = 0, running = false, visible = true;
    const mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999 };
    const t0 = performance.now();

    const draw = (now) => {
      ctx.clearRect(0, 0, w, h);
      mouse.x += (mouse.tx - mouse.x) * 0.12;
      mouse.y += (mouse.ty - mouse.y) * 0.12;
      const t = (now - t0) / 1000;
      const phase = (t % SWEEP_EVERY) / SWEEP_EVERY;
      const sweep = reduced ? -1 : phase * 1.6 - 0.3; // runs past both edges

      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        const dx = d.x - mouse.x, dy = d.y - mouse.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const near = dist < REACH ? 1 - dist / REACH : 0;
        const push = near * near * 14;
        const px = d.x + (dist ? (dx / dist) * push : 0);
        const py = d.y + (dist ? (dy / dist) * push : 0);
        const band = Math.exp(-((d.s - sweep) ** 2) / 0.0016);
        const twinkle = reduced ? 0 : Math.max(0, Math.sin(t * 0.9 + d.j * 40)) * 0.06;

        const r = 1 + near * 2.2 + band * 0.9;
        if (band > 0.08 && band > near) {
          ctx.fillStyle = `rgba(40, 200, 64, ${0.12 + band * 0.62})`;
        } else {
          ctx.fillStyle = `rgba(169, 159, 250, ${0.11 + twinkle + near * 0.75})`;
        }
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      w = r.width; h = r.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dots = [];
      const ox = (w % GAP) / 2, oy = (h % GAP) / 2;
      for (let y = oy; y < h; y += GAP) {
        for (let x = ox; x < w; x += GAP) {
          // Diagonal coordinate for the sweep, 0 at top left, 1 at bottom right.
          dots.push({ x, y, s: (x + y * 0.7) / (w + h * 0.7), j: Math.random() });
        }
      }
      if (!running) draw(performance.now());
    };

    const loop = (now) => {
      if (!running) return;
      draw(now);
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      if (reduced || running || !visible || document.hidden) return;
      running = true;
      raf = requestAnimationFrame(loop);
    };
    const stop = () => { running = false; cancelAnimationFrame(raf); };

    const onMove = (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.tx = e.clientX - r.left;
      mouse.ty = e.clientY - r.top;
      if (mouse.x < -1000) { mouse.x = mouse.tx; mouse.y = mouse.ty; }
    };
    const onLeave = () => { mouse.tx = -9999; mouse.ty = -9999; };
    const onVis = () => (document.hidden ? stop() : start());

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (visible) start(); else stop();
    });
    io.observe(canvas);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    document.addEventListener('visibilitychange', onVis);
    resize();
    start();

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
