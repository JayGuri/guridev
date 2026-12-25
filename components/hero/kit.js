// Small pieces both hero worlds share: seeded noise, a soft glow texture,
// a sweep along a curve, and the direction a compass bearing points in.

import * as THREE from 'three';

/** A seeded random in [0, 1). The same seed draws the same city every visit. */
export function rng(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// 2D gradient noise (Perlin's), about -0.7 to 0.7.
const P = new Uint8Array(512);
{
  const r = rng(20261212);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
}
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const grad = (h, x, y) => ((h & 1) ? -x : x) + ((h & 2) ? -y : y);
export function noise(x, y) {
  const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
  x -= Math.floor(x); y -= Math.floor(y);
  const u = fade(x), v = fade(y);
  const a = P[X] + Y, b = P[X + 1] + Y;
  const l1 = grad(P[a], x, y) + u * (grad(P[b], x - 1, y) - grad(P[a], x, y));
  const l2 = grad(P[a + 1], x, y - 1) + u * (grad(P[b + 1], x - 1, y - 1) - grad(P[a + 1], x, y - 1));
  return l1 + v * (l2 - l1);
}
export function fbm(x, y, oct = 5) {
  let f = 0, a = 0.5, s = 1;
  for (let i = 0; i < oct; i++) { f += noise(x * s, y * s) * a; s *= 2.03; a *= 0.5; }
  return f;
}
/** Ridged noise: sharp crests, as on young mountains. 0 to about 1. */
export function ridged(x, y, oct = 6) {
  let f = 0, a = 0.5, s = 1, w = 1;
  for (let i = 0; i < oct; i++) {
    let n = 1 - Math.abs(noise(x * s, y * s) * 1.4);
    n *= n * w;
    w = Math.min(1, n * 1.6);
    f += n * a; s *= 2.07; a *= 0.5;
  }
  return f;
}

// Building a world is a lot of small work. Called between pieces of it, this
// hands the page back once a few milliseconds are used up, so a tap or a
// scroll never waits, on a slow phone either.
const SLICE = 5; // ms
let since = 0;
export async function breathe() {
  if (performance.now() - since < SLICE) return;
  await (globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise((r) => setTimeout(r, 0)));
  since = performance.now();
}

/** A soft round light, white, for sprites and points. */
let glowTex;
export function glowTexture() {
  if (glowTex) return glowTex;
  const S = 64, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.16, 'rgba(255,255,255,0.85)');
  r.addColorStop(0.42, 'rgba(255,255,255,0.18)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, S, S);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

// The camera on the Bandra rocks faces this compass bearing (west, a little
// south): the sun sets in frame all year, from 246° in December to 295° in June.
export const FACING = 268;
const D2R = Math.PI / 180;
/** World direction for a compass bearing and an altitude, in degrees. -z is the way the camera faces. */
export function bearingDir(bearing, altitude, out = new THREE.Vector3(), facing = FACING) {
  const rel = (bearing - facing) * D2R, a = altitude * D2R;
  return out.set(Math.sin(rel) * Math.cos(a), Math.sin(a), -Math.cos(rel) * Math.cos(a));
}
/** A point on the ground at an angle off the camera's line (degrees, + is right) and a distance. */
export function polar(rel, dist, y = 0) {
  return new THREE.Vector3(Math.sin(rel * D2R) * dist, y, -Math.cos(rel * D2R) * dist);
}

/**
 * A box section swept along a curve, kept level (a deck, a parapet, a road).
 * width across, height down from the curve. Normals are flat per face.
 */
export function sweepBox(curve, { width, height, samples = 200 }) {
  const pts = curve.getSpacedPoints(samples);
  const pos = [], nor = [];
  const up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(), t = new THREE.Vector3();
  const corners = (p, i) => {
    t.copy(pts[Math.min(i + 1, samples)]).sub(pts[Math.max(i - 1, 0)]).normalize();
    side.crossVectors(t, up).normalize();
    const l = p.clone().addScaledVector(side, -width / 2), r = p.clone().addScaledVector(side, width / 2);
    return [l, r, r.clone().setY(r.y - height), l.clone().setY(l.y - height), side.clone()];
  };
  const quad = (a, b, c, d, n) => {
    pos.push(...a.toArray(), ...c.toArray(), ...b.toArray(), ...a.toArray(), ...d.toArray(), ...c.toArray());
    for (let k = 0; k < 6; k++) nor.push(n.x, n.y, n.z);
  };
  let prev = corners(pts[0], 0);
  for (let i = 1; i <= samples; i++) {
    const cur = corners(pts[i], i);
    const [l0, r0, rb0, lb0, s0] = prev, [l1, r1, rb1, lb1] = cur;
    quad(l0, l1, r1, r0, up);                        // top
    quad(lb0, rb0, rb1, lb1, up.clone().negate());   // underside
    quad(r0, r1, rb1, rb0, s0);                      // right face
    quad(l1, l0, lb0, lb1, s0.clone().negate());     // left face
    prev = cur;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

export const smooth = (t) => t * t * (3 - 2 * t);
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
