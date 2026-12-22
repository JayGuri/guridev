'use client';

// The cube in the header: scrambled at the top of the page, one turn nearer
// solved with every stretch you read, solved at the end. A new 20-move
// scramble each day, on Mumbai's calendar, and the same for everyone.
// Drawn on a small 2D canvas, and only when something changed.

import { useEffect, useRef, useState } from 'react';
import { route, paint } from '@/lib/cube';
import { scramble } from '@/lib/commands';

export const TURNS = 20;
export const YAW = -0.62, PITCH = 0.5;

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
export function daysCube() {
  let s = Number(today().replaceAll('-', '')) % 2147483647;
  return route(scramble(TURNS, () => (s = (s * 16807) % 2147483647) / 2147483647));
}
export const ease = (t) => t * t * (3 - 2 * t);

/** Size the canvas to its box at the screen's resolution; true once it has a size. */
export function fit(canvas) {
  const w = Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1));
  if (w && canvas.width !== w) { canvas.width = w; canvas.height = w; }
  return w > 0;
}

export default function Cube({ className }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current, ctx = canvas.getContext('2d');
    const { states, moves } = daysCube();
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let at = null, raf = 0;
    const want = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      return max > 0 ? Math.min(TURNS, (window.scrollY / max) * TURNS * 1.01) : 0;
    };
    const draw = () => {
      if (!fit(canvas)) return;
      const k = Math.min(TURNS - 1, Math.floor(at));
      paint(ctx, canvas.width, states[k], moves[k], ease(at - k), YAW, PITCH);
    };
    const tick = () => {
      raf = 0;
      // Turns finish: it comes to rest on whole ones, never part way.
      const goal = Math.round(want());
      if (at === null || still) at = goal;
      else at += Math.sign(goal - at) * Math.min(Math.abs(goal - at), Math.max(0.09, Math.abs(goal - at) * 0.2));
      draw();
      if (at !== goal) raf = requestAnimationFrame(tick);
    };
    const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
    wake();
    const ro = new ResizeObserver(wake);
    ro.observe(canvas);
    window.addEventListener('scroll', wake, { passive: true });
    return () => { ro.disconnect(); window.removeEventListener('scroll', wake); cancelAnimationFrame(raf); };
  }, []);
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

/**
 * The same cube at the end of the page, large. It makes its last eight turns as
 * it comes into view; drag to look round it, or scramble it and send it home.
 */
export function BigCube() {
  const ref = useRef(null);
  const act = useRef(null);
  const [home, setHome] = useState(true);

  useEffect(() => {
    const canvas = ref.current, ctx = canvas.getContext('2d');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let { states, moves } = daysCube();
    let at = still ? TURNS : TURNS - 8, goal = at, raf = 0, last = 0;
    let yaw = YAW, pitch = PITCH, spin = 0, drag = null;

    const draw = () => {
      if (!fit(canvas)) return;
      const k = Math.min(TURNS - 1, Math.floor(at));
      paint(ctx, canvas.width, states[k], moves[k], ease(at - k), yaw, pitch);
    };
    const tick = (now) => {
      raf = 0;
      const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
      // Scrambling is quick; solving is slow enough to follow.
      if (at !== goal) at = goal > at ? Math.min(goal, at + dt * 4.2) : Math.max(goal, at - dt * 14);
      if (still) at = goal;
      if (!drag && spin) { yaw += spin * dt; spin *= Math.exp(-dt * 2.4); if (Math.abs(spin) < 0.02) spin = 0; }
      draw();
      if (at !== goal || spin) raf = requestAnimationFrame(tick); else last = 0;
    };
    const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };

    act.current = (solve) => {
      if (!solve) { ({ states, moves } = route(scramble(TURNS))); at = TURNS; }
      goal = solve ? TURNS : 0;
      wake();
    };
    const down = (e) => { drag = { x: e.clientX, y: e.clientY, t: e.timeStamp }; spin = 0; canvas.setPointerCapture(e.pointerId); };
    const move = (e) => {
      if (!drag) return;
      const dx = (e.clientX - drag.x) * 0.009, dt = Math.max(8, e.timeStamp - drag.t) / 1000;
      yaw += dx; pitch = Math.max(-1.2, Math.min(1.2, pitch + (e.clientY - drag.y) * 0.007));
      spin = Math.max(-7, Math.min(7, dx / dt));
      drag = { x: e.clientX, y: e.clientY, t: e.timeStamp };
      wake();
    };
    const up = () => { drag = null; if (still) spin = 0; wake(); };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { goal = TURNS; wake(); io.disconnect(); } }, { threshold: 0.6 });
    io.observe(canvas);
    const ro = new ResizeObserver(wake);
    ro.observe(canvas);
    return () => { io.disconnect(); ro.disconnect(); cancelAnimationFrame(raf); };
  }, []);

  return (
    <div className="ct-cube">
      <canvas ref={ref} role="img" aria-label={home ? 'A solved cube. Drag to turn it round.' : 'A scrambled cube. Drag to turn it round.'} />
      <button type="button" className="btn btn-ghost" onClick={() => { act.current?.(!home); setHome(!home); }}>
        {home ? 'Scramble it' : 'Solve it'}
      </button>
    </div>
  );
}
