// A 3x3 cube as 54 stickers on an integer grid, and a painter for a 2D canvas.
// No WebGL: the hero and the desk already hold a context each.
// Scrambles come from lib/commands.js, in cube notation ("R U2 F'").
// Checked by lib/cube.check.mjs (npm run check).

export const FACES = {
  U: { axis: 1, side: 1, color: '#EEF2F3' },
  D: { axis: 1, side: -1, color: '#F6C744' },
  R: { axis: 0, side: 1, color: '#E8463A' },
  L: { axis: 0, side: -1, color: '#F28C38' },
  F: { axis: 2, side: 1, color: '#4FBF78' },
  B: { axis: 2, side: -1, color: '#4C8FE8' },
};
const NAMES = Object.keys(FACES);

/** Fifty-four stickers: p the cubie, n the way the sticker faces, f its colour. */
export function solved() {
  return NAMES.flatMap((f) => {
    const { axis, side } = FACES[f];
    const [a, b] = [0, 1, 2].filter((k) => k !== axis);
    const out = [];
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        const p = [0, 0, 0], n = [0, 0, 0];
        p[axis] = side; p[a] = i; p[b] = j; n[axis] = side;
        out.push({ p, n, f });
      }
    }
    return out;
  });
}

// A quarter turn about an axis, on whole numbers, so nothing drifts.
const quarter = ([x, y, z], axis, s) => (axis === 0 ? [x, -s * z, s * y] : axis === 1 ? [s * z, y, -s * x] : [-s * y, s * x, z]);

/** "R U2 F'" to [{ f, q }]: q quarter turns, clockwise looking at the face. */
export const parse = (text) => text.trim().split(/\s+/).map((t) => ({ f: t[0], q: t[1] === '2' ? 2 : t[1] ? -1 : 1 }));

export function turn(state, { f, q }) {
  const { axis, side } = FACES[f];
  const s = -side * Math.sign(q);
  let out = state;
  for (let i = 0; i < Math.abs(q); i++) {
    out = out.map((c) => (c.p[axis] === side ? { ...c, p: quarter(c.p, axis, s), n: quarter(c.n, axis, s) } : c));
  }
  return out;
}

export const isSolved = (state) => NAMES.every((k) => {
  const { axis, side } = FACES[k];
  return new Set(state.filter((c) => c.n[axis] === side).map((c) => c.f)).size === 1;
});

/** Every position on the way from scrambled to solved, and the turns between them. */
export function route(text) {
  const mix = parse(text);
  const moves = mix.map((m) => ({ f: m.f, q: -m.q })).reverse();
  const states = [mix.reduce(turn, solved())];
  moves.forEach((m) => states.push(turn(states.at(-1), m)));
  return { states, moves };
}

const spin = ([x, y, z], axis, a) => {
  const c = Math.cos(a), s = Math.sin(a);
  return axis === 0 ? [x, c * y - s * z, s * y + c * z] : axis === 1 ? [c * x + s * z, y, c * z - s * x] : [c * x - s * y, s * x + c * y, z];
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const shade = (hex, l) => `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * l)).join()})`;
const SIDES = NAMES.map((f) => { const n = [0, 0, 0]; n[FACES[f].axis] = FACES[f].side; return n; });
const EYE = 9; // how far the eye sits from the cube's centre, in cubies

/**
 * Draw a state with `move` part done (0 to 1), seen from yaw and pitch, on a
 * square canvas `size` pixels across. Cubies are painted whole, far ones first.
 */
export function paint(ctx, size, state, move, part, yaw, pitch, body = '#0B0F12') {
  const face = move && FACES[move.f];
  const a = move ? -face.side * move.q * part * (Math.PI / 2) : 0;
  const see = (v, turning) => spin(spin(turning ? spin(v, face.axis, a) : v, 1, yaw), 0, pitch);
  const px = ([x, y, z]) => { const w = (size * 1.62) / (EYE - z); return [size / 2 + x * w, size / 2 - y * w]; };

  const by = new Map();
  for (const c of state) {
    const key = c.p.join();
    if (!by.has(key)) by.set(key, { p: c.p, stickers: [] });
    by.get(key).stickers.push(c);
  }
  const cubies = [...by.values()].map((q) => {
    const turning = !!face && q.p[face.axis] === face.side;
    return { ...q, turning, z: see(q.p, turning)[2] };
  });
  // The turning layer is a slab: all of it is nearer than the rest, or all of it farther.
  const near = face && see(SIDES[NAMES.indexOf(move.f)])[2] > 0;
  cubies.sort((m, n) => (m.turning !== n.turning ? (m.turning === near ? 1 : -1) : m.z - n.z));

  // One side of a cubie, `half` across, as screen points; null when it faces away.
  const quad = (p, n, half, turning) => {
    const mid = see(p.map((v, i) => v + n[i] * 0.5), turning);
    if (dot(see(n, turning), [-mid[0], -mid[1], EYE - mid[2]]) <= 0) return null;
    const ax = n.findIndex((v) => v !== 0);
    const [u, v] = [0, 1, 2].filter((i) => i !== ax);
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => {
      const c = p.map((w, k) => w + n[k] * 0.5);
      c[u] += i * half; c[v] += j * half;
      return px(see(c, turning));
    });
  };
  const fill = (pts, color, edge) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = ctx.strokeStyle = color; ctx.lineWidth = edge;
    ctx.fill(); ctx.stroke();
  };

  ctx.clearRect(0, 0, size, size);
  ctx.lineJoin = 'round';
  for (const q of cubies) {
    for (const n of SIDES) { const pts = quad(q.p, n, 0.49, q.turning); if (pts) fill(pts, body, size * 0.012); }
    for (const c of q.stickers) {
      const pts = quad(c.p, c.n, 0.36, q.turning);
      // Lit from above and a little to the right, as the desk lamp does it.
      if (pts) fill(pts, shade(FACES[c.f].color, 0.8 + 0.2 * Math.max(0, dot(see(c.n, q.turning), [0.3, 0.78, 0.55]))), size * 0.022);
    }
  }
}
