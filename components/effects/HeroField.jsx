'use client';

// The hero's background: a field of small square dots that draws a slowly
// drifting contour map. Dots light up where they sit on a level line, so the
// terrain reads as a dotted survey map; one level is in the accent turquoise.
// Near the cursor the dots swell and lean away, and the ground rises, so the
// lines bend around it. Every few seconds a faint scan sweeps across.
// 2D canvas at ~30 fps, drawn in brightness batches; paused off screen and in
// hidden tabs; one still frame under reduced motion.

import { useEffect, useRef } from 'react';
import { THEME_EVENT } from '@/lib/theme';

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

const GAP = 13;            // dot spacing, CSS px
const LEVELS = 12;         // contour levels across the field's range
const ACCENT_LEVEL = 8;    // the one drawn in the signal colour
const LO = -0.6, HI = 0.85;
const STEP = (HI - LO) / LEVELS;
const LINE = GAP * 0.6;    // a dot this close to a level line (px) lights up
const REACH = 170;         // cursor radius, px
const SWEEP_EVERY = 9;     // seconds between scans
const BUCKETS = 10;        // brightness steps per colour (one fillStyle each)
// The two inks come from CSS (sections.css, .hero-field: color and fill), so
// the field follows the theme.
const rgb = (c) => c.match(/[\d.]+/g)?.slice(0, 3).join(', ') ?? '230, 236, 238';

export default function HeroField({ className }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return undefined;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, n = 0, cols = 1;
    let gx = new Float32Array(0), gy = new Float32Array(0), diag = new Float32Array(0), val = new Float32Array(0);
    // Per frame: position, size and brightness bucket of every dot.
    let px = new Float32Array(0), py = new Float32Array(0), ps = new Float32Array(0), pb = new Int16Array(0);
    let raf = 0, running = false, visible = true, last = 0, t = 0;
    const mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999, on: 0, ton: 0 };
    const styles = [];
    const inks = () => {
      const cs = getComputedStyle(canvas);
      const ink = rgb(cs.color), accent = rgb(cs.fill);
      styles.length = 0;
      for (let k = 0; k < BUCKETS; k++) styles.push(`rgba(${ink}, ${(0.05 + ((k + 1) / BUCKETS) * 0.5).toFixed(3)})`);
      for (let k = 0; k < BUCKETS; k++) styles.push(`rgba(${accent}, ${(0.12 + ((k + 1) / BUCKETS) * 0.7).toFixed(3)})`);
    };
    inks();

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      w = r.width; h = r.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.floor(w / GAP) + 1;
      const rows = Math.floor(h / GAP) + 1;
      const ox = (w - (cols - 1) * GAP) / 2, oy = (h - (rows - 1) * GAP) / 2;
      n = cols * rows;
      gx = new Float32Array(n); gy = new Float32Array(n); diag = new Float32Array(n); val = new Float32Array(n);
      px = new Float32Array(n); py = new Float32Array(n); ps = new Float32Array(n); pb = new Int16Array(n);
      let i = 0;
      for (let row = 0; row < rows; row++) {
        for (let c = 0; c < cols; c++, i++) {
          gx[i] = ox + c * GAP; gy[i] = oy + row * GAP;
          // 0 at the top left, 1 at the bottom right: the scan's coordinate.
          diag[i] = (gx[i] + gy[i] * 0.7) / (w + h * 0.7);
        }
      }
    };

    const compute = () => {
      const s = 0.0026, k = t * 0.035;
      const sweep = reduced ? -1 : ((t % SWEEP_EVERY) / SWEEP_EVERY) * 1.6 - 0.3;
      const hill = 0.55 * mouse.on;
      const R2 = 220 * 220;
      // Pass 1: the height of the ground under every dot.
      for (let i = 0; i < n; i++) {
        const x = gx[i], y = gy[i];
        let v = noise(x * s + k, y * s - k * 0.6) * 0.75
              + noise(x * s * 2.1 - k * 0.8, y * s * 2.1 + 3.7) * 0.25;
        if (hill > 0.001) {
          const dx = x - mouse.x, dy = y - mouse.y;
          v += hill * Math.exp(-(dx * dx + dy * dy) / R2);
        }
        val[i] = v;
      }
      // Pass 2: light the dots that sit on a level line. The distance to the
      // line is measured in pixels (height gap over the local slope), so every
      // line is one continuous dot wide, on steep ground and flat alike.
      for (let i = 0; i < n; i++) {
        const x = gx[i], y = gy[i];
        const v = val[i];
        const c = i % cols;
        const l = c > 0 ? val[i - 1] : v, r = c < cols - 1 ? val[i + 1] : v;
        const u = i >= cols ? val[i - cols] : v, d = i + cols < n ? val[i + cols] : v;
        const slope = Math.hypot(r - l, d - u) / (2 * GAP) + 1e-6;
        const q = (v - LO) / STEP - 0.5;
        const level = Math.round(q);
        const px2line = (Math.abs(q - level) * STEP) / slope;
        const onLine = px2line < LINE ? 1 - px2line / LINE : 0;
        const accent = level === ACCENT_LEVEL && onLine > 0;

        const dx = x - mouse.x, dy = y - mouse.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const near = dist < REACH ? (1 - dist / REACH) * mouse.on : 0;
        const band = sweep < -0.2 ? 0 : Math.exp(-((diag[i] - sweep) ** 2) / 0.0016);

        const push = near * near * 10;
        px[i] = x + (dist ? (dx / dist) * push : 0);
        py[i] = y + (dist ? (dy / dist) * push : 0);
        ps[i] = 1.2 + onLine * 0.9 + near * 2.2 + band * 0.6;

        const bright = Math.min(1, 0.02 + onLine * (accent ? 0.95 : 0.62) + near * 0.55 + band * 0.3);
        const bucket = Math.min(BUCKETS - 1, Math.floor(bright * BUCKETS));
        pb[i] = accent ? BUCKETS + bucket : bucket;
      }
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (let b = 0; b < BUCKETS * 2; b++) {
        ctx.fillStyle = styles[b];
        for (let i = 0; i < n; i++) {
          if (pb[i] !== b) continue;
          const sz = ps[i];
          ctx.fillRect(px[i] - sz / 2, py[i] - sz / 2, sz, sz);
        }
      }
    };

    const frame = (now) => {
      raf = 0;
      if (!running) return;
      // About 30 frames a second is plenty for a slow drift.
      if (now - last < 30) { raf = requestAnimationFrame(frame); return; }
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.033;
      last = now;
      t += dt;
      mouse.x += (mouse.tx - mouse.x) * 0.14;
      mouse.y += (mouse.ty - mouse.y) * 0.14;
      mouse.on += (mouse.ton - mouse.on) * 0.08;
      compute();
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

    const redraw = () => { resize(); compute(); draw(); };
    redraw();
    const ro = new ResizeObserver(redraw);
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); else stop(); });
    io.observe(canvas);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('mouseleave', onLeave);
    const onTheme = () => { inks(); draw(); };
    window.addEventListener(THEME_EVENT, onTheme);
    start();

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      window.removeEventListener(THEME_EVENT, onTheme);
    };
  }, []);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
