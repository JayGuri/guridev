'use client';

// The hero's background: a contour map that slowly drifts, like the terrain
// around a glacial lake. The cursor raises a hill, so the level lines bend
// around it. One level is drawn in the signal orange. 2D canvas, marching
// squares over a noise field; paused off screen, static under reduced motion.

import { useEffect, useRef } from 'react';

// Classic 2D Perlin noise, seeded so the map is the same on every load.
const P = new Uint8Array(512);
{
  let s = 1337;
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
}
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const grad = (h, x, y) => ((h & 1) ? -x : x) + ((h & 2) ? -y : y);
function noise(x, y) {
  const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
  x -= Math.floor(x); y -= Math.floor(y);
  const u = fade(x), v = fade(y);
  const a = P[X] + Y, b = P[X + 1] + Y;
  const l1 = grad(P[a], x, y) + u * (grad(P[b], x - 1, y) - grad(P[a], x, y));
  const l2 = grad(P[a + 1], x, y - 1) + u * (grad(P[b + 1], x - 1, y - 1) - grad(P[a + 1], x, y - 1));
  return l1 + v * (l2 - l1);
}

const CELL = 16;          // grid spacing in CSS px
const LEVELS = 14;        // contour lines across the field's range
const ORANGE_LEVEL = 9;   // the one drawn in the signal colour

export default function HeroField({ className }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return undefined;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = 0, h = 0, cols = 0, rows = 0, field = new Float32Array(0);
    let raf = 0, running = false, visible = true, last = 0, t = 0;
    const mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999, on: 0, ton: 0 };

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(w / CELL) + 1; rows = Math.ceil(h / CELL) + 1;
      field = new Float32Array(cols * rows);
    };

    const sample = () => {
      const s = 0.0026, k = t * 0.035;
      const R = 220;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const x = i * CELL, y = j * CELL;
          let v = noise(x * s + k, y * s - k * 0.6) * 0.75
                + noise(x * s * 2.1 - k * 0.8, y * s * 2.1 + 3.7) * 0.25;
          if (mouse.on > 0.001) {
            const dx = x - mouse.x, dy = y - mouse.y;
            v += 0.55 * mouse.on * Math.exp(-(dx * dx + dy * dy) / (R * R));
          }
          field[j * cols + i] = v;
        }
      }
    };

    // Marching squares: one path per level, segments interpolated along edges.
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const lo = -0.6, hi = 0.85;
      for (let L = 0; L < LEVELS; L++) {
        const iso = lo + ((L + 0.5) / LEVELS) * (hi - lo);
        const orange = L === ORANGE_LEVEL;
        ctx.beginPath();
        for (let j = 0; j < rows - 1; j++) {
          for (let i = 0; i < cols - 1; i++) {
            const a = field[j * cols + i], b = field[j * cols + i + 1];
            const c = field[(j + 1) * cols + i + 1], d = field[(j + 1) * cols + i];
            const code = (a > iso ? 8 : 0) | (b > iso ? 4 : 0) | (c > iso ? 2 : 0) | (d > iso ? 1 : 0);
            if (code === 0 || code === 15) continue;
            const x = i * CELL, y = j * CELL;
            const top = [x + CELL * ((iso - a) / (b - a)), y];
            const right = [x + CELL, y + CELL * ((iso - b) / (c - b))];
            const bottom = [x + CELL * ((iso - d) / (c - d)), y + CELL];
            const left = [x, y + CELL * ((iso - a) / (d - a))];
            const seg = (p, q) => { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); };
            switch (code) {
              case 1: case 14: seg(left, bottom); break;
              case 2: case 13: seg(bottom, right); break;
              case 3: case 12: seg(left, right); break;
              case 4: case 11: seg(top, right); break;
              case 5: seg(left, top); seg(bottom, right); break;
              case 6: case 9: seg(top, bottom); break;
              case 7: case 8: seg(left, top); break;
              case 10: seg(left, bottom); seg(top, right); break;
              default: break;
            }
          }
        }
        ctx.lineWidth = orange ? 1.4 : 1;
        ctx.strokeStyle = orange ? 'rgba(255, 106, 43, 0.6)' : `rgba(238, 232, 222, ${0.06 + (L / LEVELS) * 0.07})`;
        ctx.stroke();
      }
    };

    const frame = (now) => {
      raf = 0;
      if (!running) return;
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016;
      // About 30 frames a second is plenty for a slow drift.
      if (now - last < 30) { raf = requestAnimationFrame(frame); return; }
      last = now;
      t += dt;
      mouse.x += (mouse.tx - mouse.x) * 0.12;
      mouse.y += (mouse.ty - mouse.y) * 0.12;
      mouse.on += (mouse.ton - mouse.on) * 0.06;
      sample();
      draw();
      raf = requestAnimationFrame(frame);
    };
    const start = () => { if (!running && visible && !document.hidden && !reduced) { running = true; last = 0; raf = requestAnimationFrame(frame); } };
    const stop = () => { running = false; cancelAnimationFrame(raf); raf = 0; };

    const onMove = (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.tx = e.clientX - r.left; mouse.ty = e.clientY - r.top;
      if (mouse.x < -9000) { mouse.x = mouse.tx; mouse.y = mouse.ty; }
      mouse.ton = mouse.ty > 0 && mouse.ty < r.height ? 1 : 0;
    };
    const onLeave = () => { mouse.ton = 0; };

    resize();
    sample();
    draw();
    const ro = new ResizeObserver(() => { resize(); sample(); draw(); });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); else stop(); });
    io.observe(canvas);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('mouseleave', onLeave);
    start();

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
