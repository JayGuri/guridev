'use client';

// The desk: a hand-built three.js room whose three monitors are real DOM.
//
// Two renderers share one camera. A CSS3DRenderer layer sits BEHIND the WebGL
// canvas and carries one 1440x882 div per monitor; each screen mesh in the
// WebGL scene is a "hole" that writes transparent pixels, so the DOM shows
// through exactly where the screen is and anything in front of a monitor still
// covers it. The canvas ignores pointer events, so the screens get real hover,
// clicks and focus.
//
// This component knows geometry and nothing about scroll. Each frame it asks
// `frameRef.current()` for `{ w, lift }` (see components/desk/choreography.js)
// and damps the camera toward that blend of overview and dock poses.

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CSS3DRenderer, CSS3DObject } from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import { SCREENS, SCREEN_ORDER, PERSON } from '@/lib/content';

// ─── Scene Layout ─────────────────────────────────────────────────────────────
const DESK_Y = 0.80;
const MON_Y  = 1.94;
const MON_Z  = -0.44;
const FOV    = 52;
const TAN    = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

// The screen plane, and the DOM box that is mapped onto it.
export const SCREEN_PX = { w: 1600, h: 900 };
const SCREEN_W = 2.24, SCREEN_H = 1.26, SCREEN_Z = 0.064; // 16:9
const BEZEL_W = 2.58, BEZEL_H = 1.50;

// Left, centre, right: same order as SCREEN_ORDER.
const MONITORS = [
  { pos: [-2.4, MON_Y, MON_Z], rotY:  0.28 },
  { pos: [ 0.0, MON_Y, MON_Z], rotY:  0.00 },
  { pos: [ 2.4, MON_Y, MON_Z], rotY: -0.28 },
];

const OVERVIEW_LOOK = [0, 1.98, 0];
const MUG_X = -3.62, MUG_Z = 0.55;

// Space kept clear around a docked screen, in CSS px. Docked, the screen is the
// whole page: the floating nav and the switcher step aside (body.desk-docked).
const DOCK_MARGIN = { top: 10, bottom: 10, side: 10 };

const IDLE_FRAME = { w: [0, 0, 0], lift: 0 };

function drawMURedDevilToCanvas(ctx, targetCanvas, image, glowCtx, tubeCtx) {
  const fullW = image.width;
  const fullH = image.height;
  const sample = document.createElement('canvas');
  sample.width = fullW;
  sample.height = fullH;
  const sampleCtx = sample.getContext('2d');
  sampleCtx.drawImage(image, 0, 0, fullW, fullH);

  const src = sampleCtx.getImageData(0, 0, fullW, fullH);
  const px = src.data;
  const mask = new Uint8Array(fullW * fullH);
  for (let y = 0; y < fullH; y++) {
    for (let x = 0; x < fullW; x++) {
      const i = (y * fullW + x) * 4;
      const r = px[i];
      const g = px[i + 1];
      const b = px[i + 2];
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const spread = maxC - minC;
      const sat = maxC === 0 ? 0 : spread / maxC;
      const isRed = r > 58 && r > g * 1.28 && r > b * 1.28 && sat > 0.24;
      const isWhite = maxC > 170 && sat < 0.14;
      mask[y * fullW + x] = isRed || isWhite ? 1 : 0;
    }
  }

  const visited = new Uint8Array(fullW * fullH);
  const qx = new Int32Array(fullW * fullH);
  const qy = new Int32Array(fullW * fullH);
  let bestScore = 0;
  let minX = 0;
  let minY = 0;
  let maxX = fullW;
  let maxY = fullH;

  for (let y = 0; y < fullH; y++) {
    for (let x = 0; x < fullW; x++) {
      const start = y * fullW + x;
      if (!mask[start] || visited[start]) continue;

      let head = 0;
      let tail = 0;
      qx[tail] = x;
      qy[tail] = y;
      tail += 1;
      visited[start] = 1;

      let count = 0;
      let sumMax = 0;
      let cMinX = x;
      let cMinY = y;
      let cMaxX = x;
      let cMaxY = y;

      while (head < tail) {
        const cx = qx[head];
        const cy = qy[head];
        head += 1;
        const ci = cy * fullW + cx;
        const pi = ci * 4;

        count += 1;
        sumMax += Math.max(px[pi], px[pi + 1], px[pi + 2]);
        if (cx < cMinX) cMinX = cx;
        if (cy < cMinY) cMinY = cy;
        if (cx > cMaxX) cMaxX = cx;
        if (cy > cMaxY) cMaxY = cy;

        const neighbors = [
          [cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1],
        ];
        for (let n = 0; n < neighbors.length; n++) {
          const nx = neighbors[n][0];
          const ny = neighbors[n][1];
          if (nx < 0 || ny < 0 || nx >= fullW || ny >= fullH) continue;
          const ni = ny * fullW + nx;
          if (!mask[ni] || visited[ni]) continue;
          visited[ni] = 1;
          qx[tail] = nx;
          qy[tail] = ny;
          tail += 1;
        }
      }

      const avgMax = sumMax / Math.max(1, count);
      const score = count * Math.pow(avgMax / 255, 1.8);
      if (score > bestScore) {
        bestScore = score;
        minX = cMinX;
        minY = cMinY;
        maxX = cMaxX;
        maxY = cMaxY;
      }
    }
  }

  if (bestScore <= 0) {
    minX = 0;
    minY = 0;
    maxX = fullW;
    maxY = fullH;
  }

  const padX = 34;
  const padY = 28;
  minX = Math.max(0, minX - padX);
  minY = Math.max(0, minY - padY);
  maxX = Math.min(fullW, maxX + padX);
  maxY = Math.min(fullH, maxY + padY);

  const cropW = maxX - minX;
  const cropH = maxY - minY;
  ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
  ctx.drawImage(image, minX, minY, cropW, cropH, 0, 0, targetCanvas.width, targetCanvas.height);

  const keyed = ctx.getImageData(0, 0, targetCanvas.width, targetCanvas.height);
  const keyedData = keyed.data;
  for (let i = 0; i < keyedData.length; i += 4) {
    const r = keyedData[i];
    const g = keyedData[i + 1];
    const b = keyedData[i + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const spread = maxC - minC;
    const sat = maxC === 0 ? 0 : spread / maxC;
    const redLike = r > 58 && r > g * 1.24 && r > b * 1.24 && sat > 0.22;
    const whiteLike = maxC > 172 && sat < 0.15;
    const redEdge = r > 44 && r > g * 1.12 && r > b * 1.12;
    const softWhite = maxC > 126 && sat < 0.20;

    let alpha;
    if (redLike || whiteLike) {
      alpha = 1;
    } else if (redEdge || softWhite) {
      const aBase = Math.max(0, Math.min(1, (maxC - 36) / 84));
      alpha = Math.pow(aBase, 1.35) * 0.9;
    } else {
      alpha = 0;
    }

    if (whiteLike) {
      keyedData[i] = Math.min(255, r * 1.08 + 14);
      keyedData[i + 1] = Math.min(255, g * 1.08 + 14);
      keyedData[i + 2] = Math.min(255, b * 1.08 + 14);
    } else {
      keyedData[i] = Math.min(255, r * 1.20 + 18);
      keyedData[i + 1] = Math.max(0, g * 0.64);
      keyedData[i + 2] = Math.max(0, b * 0.64);
    }

    keyedData[i + 3] = Math.round(alpha * 255);
  }

  ctx.putImageData(keyed, 0, 0);

  if (glowCtx) {
    const gw = targetCanvas.width;
    const gh = targetCanvas.height;
    glowCtx.clearRect(0, 0, gw, gh);
    glowCtx.save();
    glowCtx.filter = 'blur(20px)';
    glowCtx.globalAlpha = 0.85;
    glowCtx.drawImage(targetCanvas, 0, 0);
    glowCtx.restore();

    glowCtx.globalCompositeOperation = 'source-in';
    const glowGrad = glowCtx.createLinearGradient(0, 0, 0, gh);
    glowGrad.addColorStop(0, 'rgba(255,95,95,1)');
    glowGrad.addColorStop(0.45, 'rgba(255,45,45,1)');
    glowGrad.addColorStop(1, 'rgba(205,10,10,1)');
    glowCtx.fillStyle = glowGrad;
    glowCtx.fillRect(0, 0, gw, gh);
    glowCtx.globalCompositeOperation = 'source-over';

    glowCtx.save();
    glowCtx.filter = 'blur(6px)';
    glowCtx.globalAlpha = 0.45;
    glowCtx.drawImage(targetCanvas, 0, 0);
    glowCtx.restore();
  }

  if (tubeCtx) {
    const tw = targetCanvas.width;
    const th = targetCanvas.height;
    tubeCtx.clearRect(0, 0, tw, th);

    tubeCtx.save();
    tubeCtx.filter = 'blur(1.5px)';
    tubeCtx.globalAlpha = 0.95;
    tubeCtx.drawImage(targetCanvas, 0, 0);
    tubeCtx.restore();

    tubeCtx.globalCompositeOperation = 'source-in';
    const tubeGrad = tubeCtx.createLinearGradient(0, 0, 0, th);
    tubeGrad.addColorStop(0, 'rgba(255,250,250,0.92)');
    tubeGrad.addColorStop(0.42, 'rgba(255,185,185,0.86)');
    tubeGrad.addColorStop(1, 'rgba(255,120,120,0.74)');
    tubeCtx.fillStyle = tubeGrad;
    tubeCtx.fillRect(0, 0, tw, th);
    tubeCtx.globalCompositeOperation = 'source-over';

    tubeCtx.save();
    tubeCtx.filter = 'blur(3px)';
    tubeCtx.globalAlpha = 0.48;
    tubeCtx.drawImage(targetCanvas, 0, 0);
    tubeCtx.restore();
  }
}

// ─── Sprite texture for denser mug mist ──────────────────────────────────────
function buildSteamTexture() {
  const S = 64;
  const cv = document.createElement('canvas');
  cv.width = S; cv.height = S;
  const ctx = cv.getContext('2d');
  const grad = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0, 'rgba(230,230,240,1)');
  grad.addColorStop(0.35, 'rgba(200,210,225,0.55)');
  grad.addColorStop(0.7, 'rgba(180,195,215,0.18)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(cv);
}

// ─── Rubik's-style desk puzzles ──────────────────────────────────────────────
// Built entirely from primitives so there's no asset to load. Each returns a
// THREE.Group centred on its own origin; the scene positions and spins them.
// Rounded cubie bodies + inset sticker tiles with real gaps so they read as
// actual puzzles from desk distance, not coloured blocks.
function roundedRectGeo(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return new THREE.ShapeGeometry(s, 6);
}

function regularPolyGeo(sides, radius) {
  const s = new THREE.Shape();
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(a) * radius, py = Math.sin(a) * radius;
    i === 0 ? s.moveTo(px, py) : s.lineTo(px, py);
  }
  s.closePath();
  return new THREE.ShapeGeometry(s);
}

function makeRubiks(type) {
  const g = new THREE.Group();
  const plasticMat = new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.38, metalness: 0.05 });
  const stickerCache = {};
  const sticker = (hex) =>
    (stickerCache[hex] ||= new THREE.MeshStandardMaterial({
      color: hex, roughness: 0.28, metalness: 0.03,
      emissive: new THREE.Color(hex), emissiveIntensity: 0.16,
      side: THREE.DoubleSide,
    }));

  if (type === '3x3') {
    const cs = 0.052;                 // cubie edge
    const p  = cs + 0.006;            // cubie pitch (gap = 0.006)
    const cubieGeo = new RoundedBoxGeometry(cs, cs, cs, 3, 0.008);
    const tileGeo  = roundedRectGeo(cs * 0.76, cs * 0.76, cs * 0.14);
    const COL = { px: 0x1f5fd0, nx: 0x1fa64a, py: 0xf6f6f6, ny: 0xffd21f, pz: 0xd11a1a, nz: 0xff7a1a };
    const faces = [
      ['px', [1, 0, 0]], ['nx', [-1, 0, 0]], ['py', [0, 1, 0]],
      ['ny', [0, -1, 0]], ['pz', [0, 0, 1]], ['nz', [0, 0, -1]],
    ];
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      if (x === 0 && y === 0 && z === 0) continue;
      const cubie = new THREE.Mesh(cubieGeo, plasticMat);
      cubie.position.set(x * p, y * p, z * p);
      cubie.castShadow = true;
      g.add(cubie);
      faces.forEach(([key, n]) => {
        if ((n[0] && n[0] === x) || (n[1] && n[1] === y) || (n[2] && n[2] === z)) {
          const tile = new THREE.Mesh(tileGeo, sticker(COL[key]));
          tile.position.set(x * p + n[0] * (cs / 2 + 0.001), y * p + n[1] * (cs / 2 + 0.001), z * p + n[2] * (cs / 2 + 0.001));
          if (n[0]) tile.rotation.y = n[0] * Math.PI / 2;
          else if (n[1]) tile.rotation.x = -n[1] * Math.PI / 2;
          else if (n[2] < 0) tile.rotation.y = Math.PI;
          g.add(tile);
        }
      });
    }
    return g;
  }

  if (type === 'mirror') {
    // Mirror Blocks, mid-scramble: black cubies flush on the inside, sticking
    // out by uneven amounts, each outer face carrying a mirror-finish tile.
    // Seeded so it is the same shape on every load.
    let seed = 0x5eed;
    const rand = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
    const mirror = new THREE.MeshStandardMaterial({
      color: 0xe2cf98, roughness: 0.25, metalness: 0.6,
      emissive: new THREE.Color(0x8a7440), emissiveIntensity: 0.45,
      side: THREE.DoubleSide,
    });
    const tileGeo = new THREE.PlaneGeometry(1, 1);
    const C = 0.026, GAP = 0.004, INSET = 0.007;
    const span = (i) => {
      if (i === 0) return [-C, C];
      const L = 0.03 + rand() * 0.04;
      return i > 0 ? [C + GAP, C + GAP + L] : [-(C + GAP + L), -(C + GAP)];
    };
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      if (x === 0 && y === 0 && z === 0) continue;
      const [x0, x1] = span(x), [y0, y1] = span(y), [z0, z1] = span(z);
      const sx = x1 - x0, sy = y1 - y0, sz = z1 - z0;
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
      const c = new THREE.Mesh(new RoundedBoxGeometry(sx, sy, sz, 2, 0.004), plasticMat);
      c.position.set(cx, cy, cz);
      c.castShadow = true;
      g.add(c);
      const tile = (px, py, pz, w, h, rx, ry) => {
        const m = new THREE.Mesh(tileGeo, mirror);
        m.position.set(px, py, pz);
        m.scale.set(w - INSET, h - INSET, 1);
        m.rotation.set(rx, ry, 0);
        g.add(m);
      };
      if (x) tile(x > 0 ? x1 + 0.0008 : x0 - 0.0008, cy, cz, sz, sy, 0, x * Math.PI / 2);
      if (y) tile(cx, y > 0 ? y1 + 0.0008 : y0 - 0.0008, cz, sx, sz, -y * Math.PI / 2, 0);
      if (z) tile(cx, cy, z > 0 ? z1 + 0.0008 : z0 - 0.0008, sx, sy, 0, z > 0 ? 0 : Math.PI);
    }
    return g;
  }

  return g;
}

// ─── Main Component ───────────────────────────────────────────────────────────
// mode      'pinned'  full-viewport stage, screens dock near 1:1
//           'compact' short sticky stage on phones, the whole monitor stays in frame
//           'still'   one static frame of the overview (reduced motion)
// frameRef  ref to () => ({ w: [left, centre, right], lift }) read every frame
// onScreens called with { [screenId]: HTMLElement } once the monitors exist, and
//           with null on teardown. Portal the screen content into those elements.
// onFail    called if WebGL cannot start
// onWall    wall objects ('united' | 'cube' | 'quote') are clickable from the
//           overview. Called with { type, id }:
//             'hover'   id or null, on change only
//             'focus'   first click: the camera flies to the object
//             'open'    click on the focused object again
//             'release' id null: camera back to the scroll pose (click
//                       elsewhere, Escape, 'desk:wall-release' window event,
//                       or the scroll frame moving)
export default function RoomScene({ mode = 'pinned', frameRef, onScreens, onFail, onWall }) {
  const mountRef = useRef(null);
  // Read through a ref so a new callback does not rebuild the scene.
  const onWallRef = useRef(onWall);
  useEffect(() => { onWallRef.current = onWall; });

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const W = mount.clientWidth || 1, H = mount.clientHeight || 1;
    const still = mode === 'still';
    const lite  = mode !== 'pinned' || (navigator.hardwareConcurrency || 8) <= 4;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      onFail?.();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, lite ? 1.5 : 2));
    renderer.setSize(W, H);
    renderer.shadowMap.enabled     = !lite;
    renderer.shadowMap.type        = THREE.PCFShadowMap;
    renderer.toneMapping           = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure   = 2.6;
    renderer.outputColorSpace      = THREE.SRGBColorSpace;
    renderer.domElement.className  = 'desk-gl';
    renderer.domElement.setAttribute('aria-hidden', 'true');

    // DOM layer first so it sits under the canvas.
    const cssRenderer = new CSS3DRenderer();
    cssRenderer.setSize(W, H);
    cssRenderer.domElement.className = 'desk-css';
    mount.appendChild(cssRenderer.domElement);
    mount.appendChild(renderer.domElement);

    const scene  = new THREE.Scene();
    scene.fog    = new THREE.FogExp2(0x0a0a11, 0.026);
    scene.background = new THREE.Color(0x0a0a11);
    const cssScene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(FOV, W / H, 0.1, 80);

    const S = {
      mouse:       new THREE.Vector2(),
      mouseTarget: new THREE.Vector2(),
      targetPos:   new THREE.Vector3(),
      targetLook:  new THREE.Vector3(),
      currentLook: new THREE.Vector3(),
      overview:    { pos: new THREE.Vector3(), look: new THREE.Vector3(...OVERVIEW_LOOK) },
      docks:       MONITORS.map(() => ({ pos: new THREE.Vector3(), look: new THREE.Vector3() })),
      screens:     [],
      monLights:   [],
      steamPuffs:  [],
      rubiks:      [],
      muSign: null,
      dustGeo: null, dustSpeeds: null,
      kbLight: null,
      snap: true, inView: true,
      hover: null, focus: null, focusLift: 0, docked: 0,
      disposed: false, raf: 0, running: false, last: 0, t: 0,
    };

    // Overview and dock poses depend on the stage's size, so they are rebuilt
    // on every resize. A docked screen always fits inside the margins.
    const computePoses = (w, h) => {
      const aspect = w / h;
      S.overview.pos.set(0, 2.45, THREE.MathUtils.clamp(MON_Z + 8.6 / (2 * TAN * aspect), 6.6, 9.6));

      const pinned = mode === 'pinned';
      const fitW = pinned ? SCREEN_W : BEZEL_W;
      const fitH = pinned ? SCREEN_H : BEZEL_H;
      const m = pinned ? DOCK_MARGIN : { top: h * 0.06, bottom: h * 0.16, side: w * 0.07 };
      const fw = Math.max(0.2, (w - 2 * m.side) / w);
      const fh = Math.max(0.2, (h - m.top - m.bottom) / h);
      const d  = Math.max(fitH / (fh * 2 * TAN), fitW / (fw * aspect * 2 * TAN));
      // Raising the camera moves the picture down the viewport.
      const lift = ((m.top - m.bottom) / 2 / h) * 2 * d * TAN;

      MONITORS.forEach((cfg, i) => {
        const nx = Math.sin(cfg.rotY), nz = Math.cos(cfg.rotY);
        const cx = cfg.pos[0] + nx * SCREEN_Z, cz = cfg.pos[2] + nz * SCREEN_Z;
        S.docks[i].look.set(cx, cfg.pos[1] + lift, cz);
        S.docks[i].pos.set(cx + nx * d, cfg.pos[1] + lift, cz + nz * d);
      });
    };
    computePoses(W, H);

    // ══════════════════════════════════════════════════
    // LIGHTING — rebuilt for visibility
    // ══════════════════════════════════════════════════

    // Base ambient — room is dark but not black
    scene.add(new THREE.AmbientLight(0x1a1828, 6.4));
    scene.add(new THREE.HemisphereLight(0x182040, 0x080610, 3.2));

    // Overhead warm fill (simulates ceiling track light)
    const overheadLight = new THREE.PointLight(0xffd090, 8.0, 12, 1.6);
    overheadLight.position.set(0, 5.6, 0.5);
    overheadLight.castShadow = true;
    overheadLight.shadow.mapSize.set(512, 512);
    scene.add(overheadLight);

    // Soft fill from camera direction (makes foreground visible)
    const ceilL2 = new THREE.PointLight(0xffe0b0, 3.5, 8, 1.8);
    ceilL2.position.set(-1.5, 4.8, -1.2);
    scene.add(ceilL2);

    const camFill = new THREE.PointLight(0x1e2c50, 4.5, 18, 1.2);
    camFill.position.set(0, 3.2, 6.0);
    scene.add(camFill);

    // Rim light from back (cool blue)
    const rimLight = new THREE.PointLight(0x0a1ad0, 2.8, 12, 1.4);
    rimLight.position.set(0, 3.5, -3.6);
    scene.add(rimLight);

    const muGlow = new THREE.PointLight(0xff1010, 3.8, 8.6, 1.7);
    muGlow.position.set(0, 3.95, -4.12);
    scene.add(muGlow);

    const muWallSpill = new THREE.PointLight(0xff3030, 1.15, 8.0, 2.1);
    muWallSpill.position.set(0, 2.55, -2.65);
    scene.add(muWallSpill);

    const muDeskSpill = new THREE.PointLight(0xaa1010, 0.42, 4.6, 2.3);
    muDeskSpill.position.set(0, 1.18, -0.15);
    scene.add(muDeskSpill);

    // ══════════════════════════════════════════════════
    // FLOOR — reflective dark surface
    // ══════════════════════════════════════════════════
    const floorGeo = new THREE.PlaneGeometry(22, 22);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x07080e, roughness: 0.18, metalness: 0.62,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const grid = new THREE.GridHelper(22, 36, 0x0f1526, 0x0f1526);
    grid.position.y = 0.003;
    scene.add(grid);

    // ══════════════════════════════════════════════════
    // WALLS
    // ══════════════════════════════════════════════════
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x080a12, roughness: 1.0 });

    const addWall = (w, h, x, y, z, ry) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
      m.position.set(x, y, z); m.rotation.y = ry;
      m.receiveShadow = true; scene.add(m);
    };
    addWall(22, 10, 0,   5, -4.6, 0);
    addWall(16, 10, -5.6, 5, 2.4, Math.PI / 2);
    addWall(16, 10,  5.6, 5, 2.4, -Math.PI / 2);

    // Back wall LED strip (blue accent)
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0x0c1030, emissive: new THREE.Color(0x1428c0), emissiveIntensity: 1.6,
    });
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.06, 0.06), ledMat);
    ledStrip.position.set(0, 0.62, -4.52);
    scene.add(ledStrip);

    // Under-desk LED strip (purple glow on floor)
    const deskLedMat = new THREE.MeshStandardMaterial({
      color: 0x100820, emissive: new THREE.Color(0x5020c0), emissiveIntensity: 1.6,
    });
    const deskLed = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.04, 0.04), deskLedMat);
    deskLed.position.set(0, DESK_Y - 0.06, -0.35);
    scene.add(deskLed);

    // Under-desk LED light source (actual illumination on floor)
    const deskLedLight = new THREE.PointLight(0x5020c0, 1.6, 3.5, 2.0);
    deskLedLight.position.set(0, DESK_Y - 0.08, 0.0);
    scene.add(deskLedLight);

    // Use the loaded MU red devil asset and key out black background pixels.
    const muCanvas = document.createElement('canvas');
    muCanvas.width = 900;
    muCanvas.height = 1280;
    const muCtx = muCanvas.getContext('2d');

    const muGlowCanvas = document.createElement('canvas');
    muGlowCanvas.width = muCanvas.width;
    muGlowCanvas.height = muCanvas.height;
    const muGlowCtx = muGlowCanvas.getContext('2d');

    const muTubeCanvas = document.createElement('canvas');
    muTubeCanvas.width = muCanvas.width;
    muTubeCanvas.height = muCanvas.height;
    const muTubeCtx = muTubeCanvas.getContext('2d');

    const muTex = new THREE.CanvasTexture(muCanvas);
    muTex.colorSpace = THREE.SRGBColorSpace;
    muTex.minFilter = THREE.LinearMipmapLinearFilter;
    muTex.magFilter = THREE.LinearFilter;
    muTex.generateMipmaps = true;
    muTex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

    const muGlowTex = new THREE.CanvasTexture(muGlowCanvas);
    muGlowTex.colorSpace = THREE.SRGBColorSpace;
    muGlowTex.minFilter = THREE.LinearMipmapLinearFilter;
    muGlowTex.magFilter = THREE.LinearFilter;
    muGlowTex.generateMipmaps = true;
    muGlowTex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

    const muTubeTex = new THREE.CanvasTexture(muTubeCanvas);
    muTubeTex.colorSpace = THREE.SRGBColorSpace;
    muTubeTex.minFilter = THREE.LinearMipmapLinearFilter;
    muTubeTex.magFilter = THREE.LinearFilter;
    muTubeTex.generateMipmaps = true;
    muTubeTex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

    new THREE.TextureLoader().load('/785d1f69766098745a997a84fd58212f.jpg', (loadedTexture) => {
      drawMURedDevilToCanvas(muCtx, muCanvas, loadedTexture.image, muGlowCtx, muTubeCtx);
      muTex.needsUpdate = true;
      muGlowTex.needsUpdate = true;
      muTubeTex.needsUpdate = true;
      loadedTexture.dispose();
      if (still) S.renderStill?.();
    });

    const muMat = new THREE.MeshBasicMaterial({
      map: muTex,
      transparent: true,
      opacity: 1.0,
      alphaTest: 0.03,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    const muMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.08, 2.98), muMat);
    muMesh.position.set(0, 3.99, -4.518);
    muMesh.renderOrder = 6;
    scene.add(muMesh);

    const muTubeMat = new THREE.MeshBasicMaterial({
      map: muTubeTex,
      color: 0xffdcdc,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const muTubeMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.08, 2.98), muTubeMat);
    muTubeMesh.position.set(0, 3.99, -4.525);
    muTubeMesh.renderOrder = 7;
    scene.add(muTubeMesh);

    const muGlowPlateMat = new THREE.MeshBasicMaterial({
      map: muGlowTex,
      color: 0xff4040,
      transparent: true,
      opacity: 0.30,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const muGlowPlate = new THREE.Mesh(new THREE.PlaneGeometry(2.44, 3.38), muGlowPlateMat);
    muGlowPlate.position.set(0, 3.99, -4.532);
    muGlowPlate.renderOrder = 5;
    scene.add(muGlowPlate);

    S.muSign = { mesh: muMesh, mat: muMat, glowMat: muGlowPlateMat, tubeMat: muTubeMat };

    const signFrame = new THREE.Mesh(
      new THREE.BoxGeometry(2.16, 3.06, 0.03),
      new THREE.MeshStandardMaterial({
        color: 0x080a12,
        roughness: 0.92,
        metalness: 0.12,
        transparent: true,
        opacity: 0.07,
      }),
    );
    signFrame.position.set(0, 3.99, -4.565);
    scene.add(signFrame);

    // ══════════════════════════════════════════════════
    // DESK
    // ══════════════════════════════════════════════════
    const deskTopMat = new THREE.MeshStandardMaterial({
      color: 0x1c1408, roughness: 0.74, metalness: 0.05,
    });
    const deskLegMat = new THREE.MeshStandardMaterial({
      color: 0x181c24, roughness: 0.6, metalness: 0.55,
    });

    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.072, 2.9), deskTopMat);
    deskTop.position.set(0, DESK_Y, 0.05);
    deskTop.castShadow = true; deskTop.receiveShadow = true;
    scene.add(deskTop);

    // L-frame legs
    [[-4.22, 0.55], [4.22, 0.55], [-4.22, -0.9], [4.22, -0.9]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, DESK_Y, 0.09), deskLegMat);
      leg.position.set(lx, DESK_Y / 2, lz);
      leg.castShadow = true; scene.add(leg);
    });
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(8.44, 0.05, 0.07), deskLegMat);
    crossbar.position.set(0, 0.26, -0.88);
    scene.add(crossbar);

    // ══════════════════════════════════════════════════
    // FOREGROUND KEYBOARD (key depth element)
    // ══════════════════════════════════════════════════
    const kbBodyMat = new THREE.MeshStandardMaterial({ color: 0x13172a, roughness: 0.82, metalness: 0.18 });
    const kbKeyMat  = new THREE.MeshStandardMaterial({ color: 0x1c2038, roughness: 0.88, metalness: 0.06 });
    const kbGlowMat = new THREE.MeshStandardMaterial({
      color: 0x1c2038, roughness: 0.88,
      emissive: new THREE.Color(0x4030b0), emissiveIntensity: 0.5,
    });
    const kbFnMat = new THREE.MeshStandardMaterial({
      color: 0x1c2038, roughness: 0.88,
      emissive: new THREE.Color(0x7C6FF7), emissiveIntensity: 0.3,
    });

    // Keyboard body
    const kbX = 0.08, kbZ = 0.95;
    const kb = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.042, 0.60), kbBodyMat);
    kb.position.set(kbX, DESK_Y + 0.021 + 0.001, kbZ);
    kb.castShadow = true; scene.add(kb);

    // Key grid — 5 rows × 15 cols
    const ROWS = 5, COLS = 15;
    const KW = 0.094, KD = 0.092, KH = 0.022;
    const kStartX = kbX - (COLS * (KW + 0.011)) / 2 + KW / 2;
    const kStartZ = kbZ - (ROWS * (KD + 0.011)) / 2 + KD / 2;

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (r === ROWS - 1 && c >= 5 && c <= 9) continue; // space bar area
        const isFn   = r === 0;
        const isWASD = (r === 2 && (c === 1 || c === 2 || c === 3)) || (r === 3 && c === 2);
        const mat    = isFn ? kbFnMat : isWASD ? kbGlowMat : kbKeyMat;
        const key    = new THREE.Mesh(new THREE.BoxGeometry(KW, KH, KD), mat);
        key.position.set(
          kStartX + c * (KW + 0.011),
          DESK_Y + 0.042 + KH / 2,
          kStartZ + r * (KD + 0.011),
        );
        scene.add(key);
      }
    }

    // Space bar
    const spaceBar = new THREE.Mesh(new THREE.BoxGeometry(0.56, KH, KD), kbKeyMat);
    spaceBar.position.set(kbX + 0.02, DESK_Y + 0.042 + KH / 2, kStartZ + (ROWS - 0.5) * (KD + 0.011));
    scene.add(spaceBar);

    // Wide keys (shift, backspace, enter)
    [
      [kStartX + 14 * (KW + 0.011) + 0.04, DESK_Y + 0.042 + KH / 2, kStartZ + 2 * (KD + 0.011), 0.17, KH, KD, kbGlowMat],
      [kStartX - 0.04,                       DESK_Y + 0.042 + KH / 2, kStartZ + 3 * (KD + 0.011), 0.17, KH, KD, kbKeyMat],
    ].forEach(([x, y, z, w, h, d, m]) => {
      const wideKey = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      wideKey.position.set(x, y, z);
      scene.add(wideKey);
    });

    // Keyboard backlight spill on desk surface
    const kbLight = new THREE.PointLight(0x7C6FF7, 0.7, 1.2, 2.0);
    kbLight.position.set(kbX, DESK_Y + 0.12, kbZ);
    scene.add(kbLight);
    S.kbLight = kbLight;

    // ══════════════════════════════════════════════════
    // FOREGROUND MOUSE + MOUSEPAD
    // ══════════════════════════════════════════════════
    const deskSurf = DESK_Y + 0.036;
    {
      const MX = 1.42, MZ = 0.92;

      // Pad: dark cloth with a stitched accent edge (canvas texture, faintly self-lit).
      const pc = document.createElement('canvas');
      pc.width = 512; pc.height = 346;
      const pctx = pc.getContext('2d');
      pctx.fillStyle = '#0c0e16'; pctx.fillRect(0, 0, 512, 346);
      pctx.strokeStyle = 'rgba(124,111,247,0.9)'; pctx.lineWidth = 4;
      pctx.setLineDash([12, 8]);
      pctx.strokeRect(12, 12, 488, 322);
      const padTex = new THREE.CanvasTexture(pc);
      padTex.colorSpace = THREE.SRGBColorSpace;
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(0.80, 0.008, 0.56),
        new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.95, emissive: 0xffffff, emissiveMap: padTex, emissiveIntensity: 0.45 }),
      );
      pad.position.set(MX, deskSurf + 0.004, MZ);
      pad.receiveShadow = true;
      scene.add(pad);

      // Mouse: a sphere squashed into a tapered shell, flat underneath, higher
      // at the palm. The accent ring is the same deformation at a fixed height,
      // so it hugs the body.
      const ML = 0.19, MW = 0.105, MH = 0.08;
      const deform = (x, y, z) => {
        if (y < 0) y *= 0.15;
        x *= 1 - 0.24 * Math.max(0, -z);
        y *= 1 + 0.16 * z;
        return [x * MW, y * MH, z * ML];
      };
      const shape = (geo) => {
        const v = geo.attributes.position;
        for (let i = 0; i < v.count; i++) v.setXYZ(i, ...deform(v.getX(i), v.getY(i), v.getZ(i)));
        geo.computeVertexNormals();
        return geo;
      };
      const mouse = new THREE.Group();
      const shell = new THREE.Mesh(
        shape(new THREE.SphereGeometry(1, 40, 24)),
        new THREE.MeshStandardMaterial({ color: 0x5a6078, roughness: 0.35, metalness: 0.25 }),
      );
      shell.castShadow = true;
      mouse.add(shell);

      const ringGeo = new THREE.TorusGeometry(0.99, 0.035, 6, 72);
      ringGeo.rotateX(Math.PI / 2);
      ringGeo.translate(0, 0.16, 0);
      const ring = new THREE.Mesh(shape(ringGeo), new THREE.MeshBasicMaterial({ color: 0x7C6FF7 }));
      mouse.add(ring);

      const grooveMat = new THREE.MeshBasicMaterial({ color: 0x050608 });
      // Split between the two buttons, from the nose back to the wheel well.
      const split = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.03, 0.15), grooveMat);
      split.position.set(0, MH * 0.74, -ML * 0.58);
      split.rotation.x = -0.32;
      mouse.add(split);
      // Rear edge of the buttons: a half ring on the same shell.
      const edgeGeo = new THREE.TorusGeometry(1.0, 0.035, 5, 32, Math.PI);
      edgeGeo.scale(1, 1, 0.5);
      edgeGeo.translate(0, 0, -0.12);
      mouse.add(new THREE.Mesh(shape(edgeGeo), grooveMat));

      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.021, 0.021, 0.016, 18),
        new THREE.MeshStandardMaterial({ color: 0x3a3f55, roughness: 0.6, emissive: new THREE.Color(0x7C6FF7), emissiveIntensity: 0.6 }),
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(0, MH * 0.86, -ML * 0.42);
      mouse.add(wheel);

      mouse.position.set(MX, deskSurf + 0.008 + MH * 0.15, MZ);
      mouse.rotation.y = -0.5; // angled so its length reads from the overview
      scene.add(mouse);
    }

    // ══════════════════════════════════════════════════
    // RUBIK'S PUZZLES — desk toys flanking the keyboard + mouse
    // ══════════════════════════════════════════════════
    [
      { type: '3x3',      pos: [-1.14, deskSurf + 0.086, 1.00], rotY:  0.5,  baseX:  0.12, spin:  0.13 },
      { type: 'mirror',   pos: [ 2.06, deskSurf + 0.106, 0.96], rotY:  0.7,  baseX:  0.12, spin:  0.11 },
    ].forEach((def) => {
      const grp = makeRubiks(def.type);
      grp.position.set(...def.pos);
      grp.rotation.set(def.baseX, def.rotY, 0);
      grp.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      scene.add(grp);
      S.rubiks.push({ grp, spin: def.spin, baseX: def.baseX, phase: Math.random() * 6.28 });
    });
    // Warm key light so the Mirror Blocks' tiles catch something as they turn.
    const mirrorLight = new THREE.PointLight(0xffc27a, 1.2, 1.4, 2.0);
    mirrorLight.position.set(2.3, deskSurf + 0.36, 1.26);
    scene.add(mirrorLight);

    // ══════════════════════════════════════════════════
    // DESK ACCESSORIES — personality elements
    // ══════════════════════════════════════════════════

    // Coffee mug and denser mist volume.
    const mugMat = new THREE.MeshStandardMaterial({ color: 0x200c1c, roughness: 0.72, metalness: 0.14 });
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.074, 0.19, 12), mugMat);
    mug.position.set(MUG_X, DESK_Y + 0.095, MUG_Z);
    mug.castShadow = true; scene.add(mug);

    // Mug handle (torus arc)
    const hndl = new THREE.Mesh(
      new THREE.TorusGeometry(0.068, 0.013, 6, 9, Math.PI),
      mugMat,
    );
    hndl.rotation.y = Math.PI / 2;
    hndl.position.set(MUG_X + 0.066, DESK_Y + 0.095, MUG_Z);
    scene.add(hndl);

    // Coffee surface
    const coffeeFluid = new THREE.Mesh(
      new THREE.CircleGeometry(0.078, 10),
      new THREE.MeshStandardMaterial({ color: 0x190c04, roughness: 1.0 }),
    );
    coffeeFluid.rotation.x = -Math.PI / 2;
    coffeeFluid.position.set(MUG_X, DESK_Y + 0.189, MUG_Z);
    scene.add(coffeeFluid);

    const coffeeGlow = new THREE.PointLight(0xff9050, 0.32, 0.95, 2.0);
    coffeeGlow.position.set(MUG_X, DESK_Y + 0.22, MUG_Z);
    scene.add(coffeeGlow);

    const steamTex = buildSteamTexture();
    const STEAM_PUFF_COUNT = 18;
    const spawnSteamPuff = () => {
      const mat = new THREE.SpriteMaterial({
        map: steamTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        color: new THREE.Color(0.88, 0.90, 0.95),
      });
      const sprite = new THREE.Sprite(mat);
      const scale = 0.04 + Math.random() * 0.05;
      sprite.scale.set(scale, scale, 1);
      sprite.position.set(
        MUG_X + (Math.random() - 0.5) * 0.07,
        DESK_Y + 0.20,
        MUG_Z + (Math.random() - 0.5) * 0.04,
      );
      scene.add(sprite);
      const puff = {
        sprite,
        mat,
        life: 0,
        maxLife: 1.8 + Math.random() * 1.2,
        vx: (Math.random() - 0.5) * 0.012,
        vz: (Math.random() - 0.5) * 0.008,
        baseScale: scale,
        wobblePhase: Math.random() * Math.PI * 2,
      };
      S.steamPuffs.push(puff);
      return puff;
    };
    for (let i = 0; i < STEAM_PUFF_COUNT; i++) {
      const p = spawnSteamPuff();
      p.life = Math.random() * p.maxLife;
    }

    // Diary (open pages) for a lived-in but controlled desk feel.
    const diaryCanvas = (() => {
      const dc = document.createElement('canvas');
      dc.width = 256; dc.height = 384;
      const dctx = dc.getContext('2d');
      dctx.fillStyle = '#f5ead8'; dctx.fillRect(0, 0, 128, 384);
      dctx.fillStyle = '#f0e4ce'; dctx.fillRect(128, 0, 128, 384);
      dctx.fillStyle = 'rgba(0,0,0,0.25)'; dctx.fillRect(120, 0, 16, 384);
      dctx.strokeStyle = '#c8bfa8'; dctx.lineWidth = 0.8;
      for (let ly = 32; ly < 370; ly += 22) {
        dctx.beginPath(); dctx.moveTo(136, ly); dctx.lineTo(248, ly); dctx.stroke();
      }
      dctx.strokeStyle = '#1a2040'; dctx.lineWidth = 1.1;
      [[54, 210], [76, 228], [98, 195], [120, 220], [142, 200], [164, 185]].forEach(([y, x2]) => {
        dctx.beginPath(); dctx.moveTo(136, y); dctx.lineTo(x2, y); dctx.stroke();
      });
      dctx.strokeStyle = '#6050a0'; dctx.lineWidth = 1.3;
      [60, 96, 132, 168].forEach((cy, ci) => {
        dctx.strokeRect(18, cy - 12, 14, 14);
        if (ci < 2) {
          dctx.beginPath();
          dctx.moveTo(20, cy - 3); dctx.lineTo(24, cy + 2); dctx.lineTo(30, cy - 8);
          dctx.stroke();
        }
        dctx.strokeStyle = '#8070a8'; dctx.lineWidth = 0.9;
        dctx.beginPath(); dctx.moveTo(40, cy - 2); dctx.lineTo(100, cy - 2); dctx.stroke();
        dctx.strokeStyle = '#6050a0'; dctx.lineWidth = 1.3;
      });
      dctx.fillStyle = '#ffdd44'; dctx.fillRect(200, 6, 48, 44);
      dctx.strokeStyle = '#e0c020'; dctx.lineWidth = 0.5; dctx.strokeRect(200, 6, 48, 44);
      dctx.fillStyle = '#333'; dctx.font = '8px Arial'; dctx.fillText('TODO:', 204, 20); dctx.fillText('ship!', 204, 34);
      return new THREE.CanvasTexture(dc);
    })();
    const diaryTop = new THREE.Mesh(
      new THREE.PlaneGeometry(0.60, 0.90),
      new THREE.MeshBasicMaterial({ map: diaryCanvas }),
    );
    diaryTop.rotation.x = -Math.PI / 2;
    diaryTop.position.set(-3.50, DESK_Y + 0.017, -0.08);
    diaryTop.rotation.z = 0.18;
    scene.add(diaryTop);
    const diaryBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.60, 0.022, 0.90),
      new THREE.MeshStandardMaterial({ color: 0x1a1030, roughness: 0.88 }),
    );
    diaryBody.position.set(-3.50, DESK_Y + 0.009, -0.08);
    diaryBody.rotation.y = 0.18;
    scene.add(diaryBody);

    // Pen on notebook
    const penMat = new THREE.MeshStandardMaterial({ color: 0x28C840, roughness: 0.6, metalness: 0.3, emissive: new THREE.Color(0x28C840), emissiveIntensity: 0.05 });
    const pen    = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.36, 6), penMat);
    pen.rotation.set(Math.PI / 2, 0, 0.18); pen.position.set(-3.40, DESK_Y + 0.042, 0.10);
    scene.add(pen);

    // Mini cactus (right side)
    const potMat  = new THREE.MeshStandardMaterial({ color: 0x2a1e14, roughness: 0.9 });
    const cactMat = new THREE.MeshStandardMaterial({ color: 0x1a3418, roughness: 0.88 });
    const pot     = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.105, 0.22, 8), potMat);
    pot.position.set(3.9, DESK_Y + 0.11, 0.38); scene.add(pot);
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.122, 0.022, 8),
      new THREE.MeshStandardMaterial({ color: 0x1a1008, roughness: 1.0 }));
    soil.position.set(3.9, DESK_Y + 0.221, 0.38); scene.add(soil);
    const cactus = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.30, 7), cactMat);
    cactus.position.set(3.9, DESK_Y + 0.37, 0.38); scene.add(cactus);
    [-1, 1].forEach((side) => {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.030, 0.15, 5), cactMat);
      arm.rotation.z = side * 0.75;
      arm.position.set(3.9 + side * 0.095, DESK_Y + 0.44, 0.38);
      scene.add(arm);
    });

    // USB hub / dock
    const hubMat = new THREE.MeshStandardMaterial({ color: 0x101418, roughness: 0.6, metalness: 0.45 });
    const hub    = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.062, 0.13), hubMat);
    hub.position.set(2.8, DESK_Y + 0.031, 0.28); scene.add(hub);
    [0, 1, 2].forEach((hi) => {
      const lit  = hi === 0;
      const ind  = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.009, 0.014),
        new THREE.MeshStandardMaterial({
          color: lit ? 0x28C840 : 0x202830,
          emissive: lit ? new THREE.Color(0x28C840) : new THREE.Color(0),
          emissiveIntensity: lit ? 1.0 : 0,
        }));
      ind.position.set(2.68 + hi * 0.064, DESK_Y + 0.065, 0.28);
      scene.add(ind);
    });

    // Wireless earbuds case (small)
    const earCase = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.06, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x141820, roughness: 0.65, metalness: 0.4 }),
    );
    earCase.position.set(3.2, DESK_Y + 0.03, -0.28); earCase.rotation.y = 0.4;
    scene.add(earCase);

    // ══════════════════════════════════════════════════
    // SHELVES (RIGHT WALL)
    // ══════════════════════════════════════════════════
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x111008, roughness: 0.9, metalness: 0.12 });
    const bookPalette = [0x8B2252, 0x1f4fa0, 0x2a6b3a, 0x8c6b20, 0x5c2a8c, 0x7a2828];

    [{ y: 1.85, bookCount: 5 }, { y: 2.95, bookCount: 4 }].forEach(({ y, bookCount }, si) => {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.048, 0.30), shelfMat);
      shelf.position.set(5.1, y, -1.8); shelf.castShadow = true; scene.add(shelf);

      let bx = 4.44;
      for (let b = 0; b < bookCount; b++) {
        const bh = 0.22 + Math.random() * 0.12;
        const bw = 0.055 + Math.random() * 0.038;
        const book = new THREE.Mesh(
          new THREE.BoxGeometry(bw, bh, 0.24),
          new THREE.MeshStandardMaterial({ color: bookPalette[(si * 3 + b) % bookPalette.length], roughness: 0.92 }),
        );
        book.position.set(bx + bw / 2, y + bh / 2 + 0.024, -1.8);
        book.rotation.z = (Math.random() - 0.5) * 0.06;
        scene.add(book); bx += bw + 0.016;
      }
    });

    // Small vinyl figure on top shelf
    const figMat = new THREE.MeshStandardMaterial({ color: 0x28303e, roughness: 0.68, metalness: 0.35 });
    const figBody = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.13, 0.065), figMat);
    figBody.position.set(5.42, 2.95 + 0.024 + 0.065, -1.8); scene.add(figBody);
    const figHead = new THREE.Mesh(new THREE.SphereGeometry(0.044, 7, 7), figMat);
    figHead.position.set(5.42, 2.95 + 0.024 + 0.178, -1.8); scene.add(figHead);

    // ══════════════════════════════════════════════════
    // WALL POSTERS (back wall)
    // ══════════════════════════════════════════════════
    // Two framed prints either side of the devil. Left: an unfolded cube.
    // Right: the question the site hangs on. Self-lit but dimmed (0xd8d8d8)
    // so they read from the overview without out-glowing the monitors.
    const PW = 768, PH = 960;
    const posterTex = (draw) => {
      const pc = document.createElement('canvas');
      pc.width = PW; pc.height = PH;
      const pctx = pc.getContext('2d');
      pctx.fillStyle = '#121218'; pctx.fillRect(0, 0, PW, PH);
      pctx.strokeStyle = 'rgba(255,255,255,0.18)'; pctx.lineWidth = 4;
      pctx.strokeRect(22, 22, PW - 44, PH - 44);
      draw(pctx);
      const tex = new THREE.CanvasTexture(pc);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
      return tex;
    };

    const questionTex = posterTex((c) => {
      c.font = '800 118px "Clash Display", "Inter", Arial, sans-serif';
      const lines = [];
      let line = '';
      PERSON.question.split(' ').forEach((word) => {
        const next = line ? `${line} ${word}` : word;
        if (c.measureText(next).width > PW - 140 && line) { lines.push(line); line = word; }
        else line = next;
      });
      lines.push(line);
      const LH = 132;
      let y = (PH - lines.length * LH) / 2 + 70;
      c.fillStyle = '#9d97fa';
      c.font = '700 38px "Inter", Arial, sans-serif';
      c.fillText('THE QUESTION', 70, y - 150);
      c.fillStyle = '#f6f4ef';
      c.font = '800 118px "Clash Display", "Inter", Arial, sans-serif';
      lines.forEach((l) => { c.fillText(l, 70, y); y += LH; });
      c.fillStyle = '#7C6FF7';
      c.fillRect(70, y - 40, 150, 12);
    });

    const cubeNetTex = posterTex((c) => {
      // Cross-shaped net: U on top, L F R B in a row, D below.
      const faces = [['#f2f2f2', 1, 0], ['#ff7a1a', 0, 1], ['#1fa64a', 1, 1], ['#d11a1a', 2, 1], ['#1f5fd0', 3, 1], ['#ffd21f', 1, 2]];
      const gap = 7, cell = 44, face = cell * 3 + gap * 4, ox = (PW - face * 4) / 2, oy = 170;
      faces.forEach(([col, fx, fy]) => {
        c.fillStyle = '#050507';
        c.fillRect(ox + fx * face, oy + fy * face, face, face);
        c.fillStyle = col;
        for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) {
          c.beginPath();
          c.roundRect(ox + fx * face + gap + q * (cell + gap), oy + fy * face + gap + r * (cell + gap), cell, cell, 6);
          c.fill();
        }
      });
      c.fillStyle = '#f6f4ef';
      c.font = '600 54px "JetBrains Mono", Consolas, monospace';
      c.textAlign = 'center';
      c.fillText("R U R' U'", PW / 2, oy + face * 3 + 140);
    });

    // id -> { hit (raycast mesh), center, w, h, hl (eased 0..1), apply(hl) }
    const WALL = {};
    const POSTER_W = 1.2, POSTER_H = 1.5, POSTER_Y = 3.95;
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x0b0b10, roughness: 0.6, metalness: 0.3 });
    [['cube', -2.6, cubeNetTex], ['quote', 2.6, questionTex]].forEach(([id, x, map]) => {
      const grp = new THREE.Group();
      grp.position.set(x, POSTER_Y, -4.54);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(POSTER_W + 0.06, POSTER_H + 0.06, 0.03), frameMat);
      frame.position.z = -0.018;
      grp.add(frame);
      const base = new THREE.Color(0xd8d8d8), lit = new THREE.Color(0xffffff);
      const mat = new THREE.MeshBasicMaterial({ map, color: base.clone(), toneMapped: false });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(POSTER_W, POSTER_H), mat);
      mesh.userData.wallId = id;
      grp.add(mesh);
      scene.add(grp);
      WALL[id] = {
        hit: mesh, center: grp.position.clone(), w: POSTER_W, h: POSTER_H, hl: 0,
        apply: (hl) => { grp.scale.setScalar(1 + 0.04 * hl); mat.color.lerpColors(base, lit, hl); },
      };
    });
    muMesh.userData.wallId = 'united';
    WALL.united = {
      hit: muMesh, center: muMesh.position.clone(), w: 2.08, h: 2.98, hl: 0,
      apply: (hl) => {
        const k = 1 + 0.04 * hl;
        muMesh.scale.setScalar(k); muTubeMesh.scale.setScalar(k); muGlowPlate.scale.setScalar(k);
        muTubeMat.opacity = 0.38 + 0.22 * hl;
      },
    };

    // ══════════════════════════════════════════════════
    // HEADPHONES (on a desk stand near left monitor)
    // ══════════════════════════════════════════════════
    const hpMat = new THREE.MeshStandardMaterial({ color: 0x0e1018, roughness: 0.62, metalness: 0.52 });
    const hpCushMat = new THREE.MeshStandardMaterial({ color: 0x1a1420, roughness: 0.92, metalness: 0.04 });
    const hpPole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.48, 8), hpMat);
    hpPole.position.set(-4.02, DESK_Y + 0.24, -0.55);
    scene.add(hpPole);
    const hpBase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.016, 10), hpMat);
    hpBase.position.set(-4.02, DESK_Y + 0.008, -0.55);
    scene.add(hpBase);
    const hpBand = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.019, 7, 14, Math.PI), hpMat);
    hpBand.position.set(-4.02, DESK_Y + 0.48, -0.55);
    hpBand.rotation.x = -0.18;
    scene.add(hpBand);
    [-1, 1].forEach((side) => {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.052, 10), hpMat);
      cup.rotation.x = Math.PI / 2;
      cup.position.set(-4.02 + side * 0.215, DESK_Y + 0.44, -0.55);
      scene.add(cup);
      const cushion = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.024, 7, 12), hpCushMat);
      cushion.rotation.x = Math.PI / 2;
      cushion.position.set(-4.02 + side * 0.218, DESK_Y + 0.44, -0.55);
      scene.add(cushion);
    });
    const hpCable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.007, 0.007, 0.4, 5),
      new THREE.MeshStandardMaterial({ color: 0x1a1020, roughness: 0.95 }),
    );
    hpCable.position.set(-4.02, DESK_Y + 0.20, -0.51);
    hpCable.rotation.z = 0.08;
    scene.add(hpCable);


    // ══════════════════════════════════════════════════
    // THINGS THAT ARE ACTUALLY JAY'S
    // ══════════════════════════════════════════════════

    // Camera, for the photography. Lens faces the room.
    {
      const cam = new THREE.Group();
      const bodyMat  = new THREE.MeshStandardMaterial({ color: 0x15161b, roughness: 0.55, metalness: 0.35 });
      const metalMat = new THREE.MeshStandardMaterial({ color: 0x8a8d96, roughness: 0.32, metalness: 0.9 });
      const add = (geo, mat, x, y, z) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z); m.castShadow = true; cam.add(m);
        return m;
      };
      add(new RoundedBoxGeometry(0.36, 0.21, 0.13, 3, 0.022), bodyMat, 0, 0.105, 0);
      add(new RoundedBoxGeometry(0.09, 0.21, 0.17, 3, 0.022), bodyMat, -0.14, 0.105, 0.03);
      add(new THREE.BoxGeometry(0.13, 0.06, 0.11), bodyMat, 0.02, 0.235, 0);
      add(new THREE.CylinderGeometry(0.082, 0.088, 0.17, 24), bodyMat, 0.03, 0.10, 0.145).rotation.x = Math.PI / 2;
      add(
        new THREE.TorusGeometry(0.084, 0.006, 8, 32),
        new THREE.MeshStandardMaterial({ color: 0xE8935A, roughness: 0.4, metalness: 0.5, emissive: new THREE.Color(0xE8935A), emissiveIntensity: 0.12 }),
        0.03, 0.10, 0.19,
      );
      add(
        new THREE.CircleGeometry(0.066, 24),
        new THREE.MeshStandardMaterial({ color: 0x0a1226, roughness: 0.1, metalness: 0.95 }),
        0.03, 0.10, 0.2305,
      );
      add(new THREE.CylinderGeometry(0.018, 0.018, 0.014, 12), metalMat, -0.13, 0.217, 0.03);
      add(new THREE.CylinderGeometry(0.03, 0.03, 0.018, 16), metalMat, 0.13, 0.219, 0);
      cam.position.set(3.22, deskSurf, 0.62);
      cam.rotation.y = -0.45;
      scene.add(cam);
    }

    // Raspberry Pi 5, scaled up so it reads from the overview. Board-local:
    // x along the long edge, GPIO header at the back (-z), USB + Ethernet on
    // the +x short edge, USB-C and two micro-HDMI facing the room (+z).
    let boardLedMat, boardLedLight;
    {
      const BL = 0.46, BD = 0.30, TOP = 0.022;
      const board = new THREE.Group();
      const add = (geo, mat, x, y, z) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z); board.add(m);
        return m;
      };

      const pcv = document.createElement('canvas');
      pcv.width = 768; pcv.height = 500;
      {
        const c = pcv.getContext('2d'), W = pcv.width, H = pcv.height;
        const X = (x) => ((x + BL / 2) / BL) * W, Y = (z) => ((z + BD / 2) / BD) * H;
        c.fillStyle = '#16673a'; c.fillRect(0, 0, W, H);
        // Traces and vias, seeded so the board is the same every load.
        let seed = 11;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        c.strokeStyle = 'rgba(92,190,120,0.5)'; c.lineWidth = 2.5; c.lineJoin = 'round';
        for (let i = 0; i < 60; i++) {
          let x = rnd() * W, y = rnd() * H;
          c.beginPath(); c.moveTo(x, y);
          for (let k = 0; k < 4; k++) {
            if (k % 2) y += (rnd() - 0.5) * 140; else x += (rnd() - 0.5) * 200;
            c.lineTo(x, y);
          }
          c.stroke();
        }
        c.fillStyle = 'rgba(220,190,100,0.8)';
        for (let i = 0; i < 90; i++) { c.beginPath(); c.arc(rnd() * W, rnd() * H, 2.5, 0, Math.PI * 2); c.fill(); }
        // Mounting holes: gold ring, dark centre.
        [[-BL / 2 + 0.02, -BD / 2 + 0.02], [-BL / 2 + 0.02, BD / 2 - 0.02], [-BL / 2 + 0.33, -BD / 2 + 0.02], [-BL / 2 + 0.33, BD / 2 - 0.02]].forEach(([x, z]) => {
          c.fillStyle = '#d8b35c'; c.beginPath(); c.arc(X(x), Y(z), 17, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#0a0a0a'; c.beginPath(); c.arc(X(x), Y(z), 10, 0, Math.PI * 2); c.fill();
        });
        // Silkscreen.
        c.fillStyle = '#f2f5f0'; c.strokeStyle = '#f2f5f0'; c.lineWidth = 2;
        c.font = '700 40px Inter, Arial, sans-serif';
        c.fillText('Raspberry Pi 5', X(-0.205), Y(0.098));
        c.font = '600 18px Inter, Arial, sans-serif';
        c.fillText('\u00a9 2023 Raspberry Pi Ltd', X(-0.205), Y(0.118));
        c.fillText('BCM2712', X(-0.095), Y(-0.058));
        c.fillText('RP1', X(0.075), Y(-0.022));
        c.fillText('LPDDR4X', X(-0.195), Y(-0.058));
        c.fillText('J8', X(-0.17), Y(-0.088));
        c.fillText('PWR', X(-0.222), Y(0.03));
        c.fillText('HDMI0   HDMI1', X(-0.122), Y(0.112));
        c.strokeRect(X(-0.1), Y(-0.05), X(0) - X(-0.1), Y(0.05) - Y(-0.05));
        c.strokeRect(X(0.07), Y(-0.015), X(0.135) - X(0.07), Y(0.05) - Y(-0.015));
        // Raspberry logo: a cluster of berries under two leaves.
        const lx = X(0.07), ly = Y(0.085);
        c.fillStyle = '#5fd17a';
        c.beginPath(); c.ellipse(lx - 9, ly - 22, 12, 6, -0.5, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(lx + 9, ly - 22, 12, 6, 0.5, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#d1264f';
        [[0, -10], [-9, -3], [9, -3], [0, 4], [-6, 12], [6, 12], [0, 19]].forEach(([dx, dy]) => {
          c.beginPath(); c.arc(lx + dx, ly + dy, 6.5, 0, Math.PI * 2); c.fill();
        });
      }
      const piTex = new THREE.CanvasTexture(pcv);
      piTex.colorSpace = THREE.SRGBColorSpace;
      piTex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
      const pcbEdge = new THREE.MeshStandardMaterial({ color: 0x0f4a29, roughness: 0.6 });
      const pcbTop = new THREE.MeshStandardMaterial({
        map: piTex, roughness: 0.5, metalness: 0.1,
        emissive: 0xffffff, emissiveMap: piTex, emissiveIntensity: 0.32,
      });
      add(new THREE.BoxGeometry(BL, 0.014, BD), [pcbEdge, pcbEdge, pcbTop, pcbEdge, pcbEdge, pcbEdge], 0, TOP - 0.007, 0);

      const silver = new THREE.MeshStandardMaterial({ color: 0xc4c8d0, roughness: 0.3, metalness: 0.85, emissive: 0x2a2c30, emissiveIntensity: 0.6 });
      const black  = new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.55, metalness: 0.2 });
      const hole   = new THREE.MeshBasicMaterial({ color: 0x030304 });
      const gold   = new THREE.MeshStandardMaterial({ color: 0xe0b44a, roughness: 0.3, metalness: 0.8, emissive: 0x5a4210, emissiveIntensity: 0.6 });

      // SoC under a finned heatsink, RAM and the RP1 I/O chip.
      add(new THREE.BoxGeometry(0.09, 0.012, 0.09), silver, -0.05, TOP + 0.006, 0);
      for (let f = 0; f < 6; f++) add(new THREE.BoxGeometry(0.09, 0.022, 0.006), silver, -0.05, TOP + 0.022, -0.04 + f * 0.016);
      add(new THREE.BoxGeometry(0.06, 0.008, 0.07), black, -0.15, TOP + 0.004, 0.0);
      add(new THREE.BoxGeometry(0.055, 0.007, 0.055), black, 0.102, TOP + 0.0035, 0.017);

      // 2x20 GPIO header along the back edge.
      add(new THREE.BoxGeometry(0.278, 0.014, 0.028), black, -0.01, TOP + 0.007, -0.122);
      const pins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0045, 0.03, 0.0045), gold, 40);
      const m4 = new THREE.Matrix4();
      for (let i = 0; i < 40; i++) {
        m4.makeTranslation(-0.01 - 0.13 + (i >> 1) * 0.0137, TOP + 0.018, -0.122 + ((i & 1) ? 0.0068 : -0.0068));
        pins.setMatrixAt(i, m4);
      }
      board.add(pins);

      // +x short edge: two stacked USB-A blocks and the Ethernet jack, overhanging a little.
      const portX = (len) => BL / 2 - len / 2 + 0.016;
      [[-0.09, 0.07], [-0.01, 0.07]].forEach(([z, w]) => {
        add(new THREE.BoxGeometry(0.095, 0.085, w), silver, portX(0.095), TOP + 0.0425, z);
        [0.022, 0.062].forEach((y) => add(new THREE.BoxGeometry(0.004, 0.022, w - 0.016), hole, BL / 2 + 0.0165, TOP + y, z));
      });
      add(new THREE.BoxGeometry(0.115, 0.073, 0.086), silver, portX(0.115), TOP + 0.0365, 0.095);
      add(new THREE.BoxGeometry(0.004, 0.05, 0.06), hole, BL / 2 + 0.0165, TOP + 0.034, 0.095);

      // Front long edge: USB-C power and two micro-HDMI.
      [[-0.185, 0.048, 0.018], [-0.11, 0.036, 0.016], [-0.045, 0.036, 0.016]].forEach(([x, w, h]) => {
        add(new THREE.BoxGeometry(w, h, 0.042), silver, x, TOP + h / 2, BD / 2 - 0.015);
        add(new THREE.BoxGeometry(w - 0.012, h * 0.45, 0.004), hole, x, TOP + h / 2, BD / 2 + 0.0065);
      });

      // Power LED (steady red) and activity LED (blinks in the tick).
      add(new THREE.BoxGeometry(0.012, 0.007, 0.01),
        new THREE.MeshStandardMaterial({ color: 0x400808, emissive: new THREE.Color(0xff2020), emissiveIntensity: 2.2 }),
        -0.215, TOP + 0.0035, 0.06);
      boardLedMat = new THREE.MeshStandardMaterial({ color: 0x0c2a12, emissive: new THREE.Color(0x28C840), emissiveIntensity: 0 });
      add(new THREE.BoxGeometry(0.012, 0.007, 0.01), boardLedMat, -0.215, TOP + 0.0035, 0.04);
      boardLedLight = new THREE.PointLight(0x28C840, 0, 0.7, 2.0);
      boardLedLight.position.set(-0.215, 0.06, 0.04);
      board.add(boardLedLight);

      board.position.set(-2.42, deskSurf, 0.92);
      board.rotation.y = 0.35;
      board.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      scene.add(board);
    }

    // Table tennis bat leaning back, red rubber to the room, and a ball.
    {
      const BW = 0.40, BH = 0.42, T = 0.014, RT = 0.004, HL = 0.24;
      const oval = new THREE.Shape();
      oval.absellipse(0, 0, BW / 2, BH / 2, 0, Math.PI * 2, false, 0);
      const wood = new THREE.MeshStandardMaterial({ color: 0xd2a066, roughness: 0.65, emissive: 0x3a2410, emissiveIntensity: 0.5 });
      const bat = new THREE.Group();
      const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(oval, { depth: T, bevelEnabled: false, curveSegments: 48 }), wood);
      blade.position.z = -T / 2;
      bat.add(blade);
      const rubberGeo = new THREE.ExtrudeGeometry(oval, { depth: RT, bevelEnabled: false, curveSegments: 48 });
      const red = new THREE.Mesh(rubberGeo, new THREE.MeshStandardMaterial({
        color: 0xc8141c, roughness: 0.5, emissive: new THREE.Color(0xc8141c), emissiveIntensity: 0.22,
      }));
      red.position.z = T / 2;
      bat.add(red);
      const backRubber = new THREE.Mesh(rubberGeo, new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.55 }));
      backRubber.position.z = -T / 2 - RT;
      bat.add(backRubber);
      // Handle: light wooden shoulder into the blade, then a darker flared grip.
      const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.026, 0.07, 20), wood);
      shoulder.scale.z = 0.55;
      shoulder.position.y = -BH / 2 - 0.012;
      bat.add(shoulder);
      const grip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.038, HL - 0.05, 20),
        new THREE.MeshStandardMaterial({ color: 0x4a2a14, roughness: 0.8, emissive: 0x1a0c04, emissiveIntensity: 0.5 }),
      );
      grip.scale.z = 0.6;
      grip.position.y = -BH / 2 - 0.047 - (HL - 0.05) / 2;
      bat.add(grip);
      bat.position.y = BH / 2 + HL;

      // Pivot at the butt of the handle on the desk, leaning back ~56 deg from horizontal.
      const lean = new THREE.Group();
      lean.add(bat);
      lean.rotation.x = -0.6;
      const set = new THREE.Group();
      set.add(lean);
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 20, 14),
        new THREE.MeshStandardMaterial({ color: 0xff8a2a, roughness: 0.45, emissive: new THREE.Color(0xff7a1a), emissiveIntensity: 0.3 }),
      );
      ball.position.set(-0.29, 0.055, 0.08);
      set.add(ball);
      set.position.set(-1.62, deskSurf, 0.78);
      set.rotation.y = 0.26;
      set.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      scene.add(set);
    }

    // Football on the floor beside the desk: white ball, twelve dark pentagons.
    {
      const R = 0.17;
      const ball = new THREE.Group();
      const skin = new THREE.Mesh(
        new THREE.SphereGeometry(R, 24, 16),
        new THREE.MeshStandardMaterial({ color: 0xb9bcc4, roughness: 0.6 }),
      );
      skin.castShadow = true;
      ball.add(skin);
      const patchMat = new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 0.6, side: THREE.DoubleSide });
      const patchGeo = regularPolyGeo(5, R * 0.36);
      const verts = new THREE.IcosahedronGeometry(1, 0).getAttribute('position');
      const seen = new Set();
      const up = new THREE.Vector3(0, 0, 1);
      for (let i = 0; i < verts.count; i++) {
        const n = new THREE.Vector3().fromBufferAttribute(verts, i).normalize();
        const key = `${n.x.toFixed(2)},${n.y.toFixed(2)},${n.z.toFixed(2)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const patch = new THREE.Mesh(patchGeo, patchMat);
        patch.position.copy(n).multiplyScalar(R * 0.985);
        patch.quaternion.setFromUnitVectors(up, n);
        ball.add(patch);
      }
      ball.position.set(4.95, R, -0.5);
      ball.rotation.set(0.4, 0.8, 0.2);
      scene.add(ball);
    }

    // ══════════════════════════════════════════════════
    // MONITORS
    // ══════════════════════════════════════════════════
    const bezelMat      = new THREE.MeshStandardMaterial({ color: 0x0e1218, roughness: 0.58, metalness: 0.42 });
    const innerBezelMat = new THREE.MeshStandardMaterial({ color: 0x080a0c, roughness: 1.0 });
    const standMat      = new THREE.MeshStandardMaterial({ color: 0x0e1218, roughness: 0.52, metalness: 0.58 });
    const cableMat      = new THREE.MeshStandardMaterial({ color: 0x0c0e12, roughness: 0.95 });
    // Writes transparent black with no blending: a window onto the DOM layer
    // behind the canvas. Still writes depth, so it hides what is behind it.
    const holeMat = new THREE.MeshBasicMaterial({
      color: 0x000000, opacity: 0, transparent: false, blending: THREE.NoBlending, fog: false, toneMapped: false,
    });
    const screenEls = {};
    // Things that can stand between the camera and a wall object.
    const occluders = [deskTop];

    MONITORS.forEach((cfg, idx) => {
      const id    = SCREEN_ORDER[idx];
      const color = new THREE.Color(SCREENS[id].color);
      const group = new THREE.Group();
      group.position.set(...cfg.pos);
      group.rotation.y = cfg.rotY;

      const bezel = new THREE.Mesh(new THREE.BoxGeometry(BEZEL_W, BEZEL_H, 0.115), bezelMat);
      bezel.castShadow = true; group.add(bezel);

      const ib = new THREE.Mesh(new THREE.BoxGeometry(2.36, 1.34, 0.058), innerBezelMat);
      ib.position.z = 0.031; group.add(ib);

      const hole = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN_W, SCREEN_H), holeMat);
      hole.position.z = SCREEN_Z;
      group.add(hole);
      occluders.push(bezel, hole);

      // The DOM screen, in a parallel scene with the same transform.
      const el = document.createElement('div');
      el.className = 'desk-screen';
      el.dataset.screen = id;
      el.style.width  = `${SCREEN_PX.w}px`;
      el.style.height = `${SCREEN_PX.h}px`;
      el.style.setProperty('--accent', SCREENS[id].color);
      const cssObj = new CSS3DObject(el);
      el.style.userSelect = '';
      cssObj.scale.setScalar(SCREEN_W / SCREEN_PX.w);
      cssObj.position.z = SCREEN_Z;
      const holder = new THREE.Group();
      holder.position.copy(group.position);
      holder.rotation.copy(group.rotation);
      holder.add(cssObj);
      cssScene.add(holder);
      screenEls[id] = el;

      // Faint window glare, faded out as the camera docks so text stays clean.
      const glareMat = new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0.03,
        blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const glare = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 1.08), glareMat);
      glare.position.set(-0.56, 0.0, SCREEN_Z + 0.003);
      glare.rotation.z = 0.18;
      group.add(glare);

      // Accent halo around the bezel.
      const glowMat = new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.04,
        blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.74, 1.72), glowMat);
      glow.position.z = 0.062; group.add(glow);

      // The base stays where it was on the desk; the neck reaches up to the shorter 16:9 bezel.
      const neckH = 1.23 - BEZEL_H / 2;
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.112, neckH, 0.112), standMat);
      neck.position.set(0, -BEZEL_H / 2 - neckH / 2, 0); group.add(neck);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.052, 0.40), standMat);
      base.position.set(0, -0.81 - 0.42 - 0.026, 0); group.add(base);

      // Post-it notes along the top edge. Lit by the room, so they stay dim.
      const postItColors = [0x8f7a26, 0x8a4840, 0x356d8a];
      const postItCount  = idx === 0 ? 2 : idx === 2 ? 3 : 1;
      for (let pi = 0; pi < postItCount; pi++) {
        const piMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(0.19, 0.19),
          new THREE.MeshStandardMaterial({ color: postItColors[pi % postItColors.length], roughness: 0.95, side: THREE.DoubleSide }),
        );
        piMesh.position.set(-0.4 + pi * 0.44, BEZEL_H / 2 + 0.095, 0.06);
        piMesh.rotation.z = (Math.random() - 0.5) * 0.35;
        group.add(piMesh);
      }

      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.75, 5), cableMat);
      cable.position.set(0.3, -0.81 - 0.58, 0.04);
      cable.rotation.z = 0.12; group.add(cable);

      // The screen's own light on the desk, in its accent colour.
      const ml = new THREE.PointLight(color, 1.4, 5.5, 2.0);
      ml.position.set(cfg.pos[0], 1.42, 1.0);
      scene.add(ml);
      S.monLights.push(ml);

      scene.add(group);
      S.screens.push({ glowMat, glareMat });
    });

    // ══════════════════════════════════════════════════
    // FLOATING DUST PARTICLES
    // ══════════════════════════════════════════════════
    const DC   = lite ? 90 : 240;
    const dPos = new Float32Array(DC * 3);
    const dSpd = new Float32Array(DC);
    for (let i = 0; i < DC; i++) {
      dPos[i * 3]     = (Math.random() - 0.5) * 18;
      dPos[i * 3 + 1] = Math.random() * 7;
      dPos[i * 3 + 2] = (Math.random() - 0.5) * 12 - 1;
      dSpd[i]         = 0.18 + Math.random() * 0.54;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
    const dustMat = new THREE.PointsMaterial({ color: 0x2a3050, size: 0.018, transparent: true, opacity: 0.5 });
    scene.add(new THREE.Points(dustGeo, dustMat));
    S.dustGeo = dustGeo; S.dustSpeeds = dSpd;

    // ══════════════════════════════════════════════════
    // RENDER LOOP
    // ══════════════════════════════════════════════════
    // ══════════════════════════════════════════════════
    // WALL OBJECTS — hover, focus, open
    // ══════════════════════════════════════════════════
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const pickList = [...Object.values(WALL).map((o) => o.hit), ...occluders];
    const emitWall = (ev) => { onWallRef.current?.(ev); };
    // The wall object under the pointer, or null. Only from the overview, never
    // through a monitor (DOM screens are behind the canvas, so a click on one
    // still bubbles here) and only if nothing on the desk is in the way.
    const pick = (e) => {
      if (S.docked >= 0.05 || e.target.closest?.('.desk-screen')) return null;
      const rect = mount.getBoundingClientRect();
      ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, ((e.clientY - rect.top) / rect.height) * -2 + 1);
      raycaster.setFromCamera(ndc, camera);
      return raycaster.intersectObjects(pickList, false)[0]?.object.userData.wallId || null;
    };
    const setHover = (id) => {
      if (id === S.hover) return;
      S.hover = id;
      mount.style.cursor = id ? 'pointer' : '';
      emitWall({ type: 'hover', id });
    };
    const focus = (id) => {
      S.focus = id;
      S.focusLift = frameRef?.current?.()?.lift || 0;
      emitWall({ type: 'focus', id });
    };
    const release = () => {
      if (!S.focus) return;
      S.focus = null;
      emitWall({ type: 'release', id: null });
    };

    let steamSpawnTimer = 0;
    let muFlickerTimer = 0;
    let nextFlickerAt = 4 + Math.random() * 6;
    const LAMBDA = mode === 'pinned' ? 7 : 3.2; // camera damping, 1/s

    const tick = (now) => {
      if (S.disposed) return;
      if (!still) {
        if (!S.running) return;
        S.raf = requestAnimationFrame(tick);
      }
      const dt = still ? 0 : Math.min((now - S.last) / 1000, 0.05);
      S.last = now;
      S.t += dt;
      const t = S.t;
      const step = dt * 60; // old per-frame constants were tuned at 60fps

      // Dust drift
      const dp = S.dustGeo.attributes.position.array;
      for (let i = 0; i < DC; i++) {
        dp[i * 3 + 1] += S.dustSpeeds[i] * dt;
        dp[i * 3]     += Math.sin(t * 0.28 + i * 1.1) * 0.0003 * step;
        if (dp[i * 3 + 1] > 7) dp[i * 3 + 1] = 0;
      }
      S.dustGeo.attributes.position.needsUpdate = true;

      // Steam with constant respawn.
      steamSpawnTimer += dt;
      if (steamSpawnTimer > 0.22) {
        steamSpawnTimer = 0;
        if (S.steamPuffs.length < 22) spawnSteamPuff();
      }
      for (let i = S.steamPuffs.length - 1; i >= 0; i--) {
        const p = S.steamPuffs[i];
        p.life += dt;
        const progress = p.life / p.maxLife;
        const rawOpacity = progress < 0.3 ? (progress / 0.3) * 0.38 : (1 - (progress - 0.3) / 0.7) * 0.38;
        p.mat.opacity = Math.max(0, rawOpacity);
        const s = p.baseScale * (1 + progress * 2.4);
        p.sprite.scale.set(s, s, 1);
        p.sprite.position.y += 0.0045 * step;
        p.sprite.position.x += (p.vx + Math.sin(t * 1.4 + p.wobblePhase) * 0.0006) * step;
        p.sprite.position.z += p.vz * step;
        if (p.life >= p.maxLife) {
          scene.remove(p.sprite);
          p.mat.dispose();
          S.steamPuffs.splice(i, 1);
          spawnSteamPuff();
        }
      }

      // Neon sign sporadic flicker + continuous breathing.
      muFlickerTimer += dt;
      if (muFlickerTimer >= nextFlickerAt) {
        muFlickerTimer = 0;
        nextFlickerAt = 4 + Math.random() * 8;
        const doFlicker = async () => {
          if (!S.muSign || S.disposed) return;
          S.muSign.mat.opacity = 0.1;
          if (S.muSign.glowMat) S.muSign.glowMat.opacity = 0.05;
          muGlow.intensity = 0.08;
          muWallSpill.intensity = 0.18;
          muDeskSpill.intensity = 0.08;
          await new Promise((r) => setTimeout(r, 60));
          if (!S.muSign || S.disposed) return;
          S.muSign.mat.opacity = 0.98;
          if (S.muSign.glowMat) S.muSign.glowMat.opacity = 0.25;
          muGlow.intensity = 3.5;
          muWallSpill.intensity = 1.05;
          muDeskSpill.intensity = 0.36;
          await new Promise((r) => setTimeout(r, 40));
          if (!S.muSign || S.disposed) return;
          S.muSign.mat.opacity = 0.06;
          if (S.muSign.glowMat) S.muSign.glowMat.opacity = 0.02;
          muGlow.intensity = 0.04;
          muWallSpill.intensity = 0.12;
          muDeskSpill.intensity = 0.05;
          await new Promise((r) => setTimeout(r, 80));
          if (!S.muSign || S.disposed) return;
          S.muSign.mat.opacity = 0.98;
          if (S.muSign.glowMat) S.muSign.glowMat.opacity = 0.24 + Math.sin(t * 1.1) * 0.03;
          muGlow.intensity = 3.5 + Math.sin(t) * 0.18;
          muWallSpill.intensity = 1.02 + Math.sin(t * 0.8) * 0.08;
          muDeskSpill.intensity = 0.34 + Math.sin(t * 0.7) * 0.04;
        };
        doFlicker();
      }
      if (S.muSign && S.muSign.mat.opacity > 0.5) {
        if (S.muSign.glowMat) {
          S.muSign.glowMat.opacity = 0.23 + Math.sin(t * 0.9) * 0.03;
        }
        muGlow.intensity = 3.4 * (1.0 + Math.sin(t * 0.7) * 0.06);
        muWallSpill.intensity = 0.98 + Math.sin(t * 0.6) * 0.08;
        muDeskSpill.intensity = 0.32 + Math.sin(t * 0.75) * 0.04;
      }

      if (S.kbLight) S.kbLight.intensity = 0.7 + Math.sin(t * 1.8) * 0.2;

      // Dev board LED: two short blinks, then a pause.
      const ledOn = still || (t % 2.4) < 0.09 || ((t % 2.4) > 0.22 && (t % 2.4) < 0.31);
      boardLedMat.emissiveIntensity = ledOn ? 2.4 : 0.05;
      boardLedLight.intensity = ledOn ? 0.5 : 0;

      // Rubik's puzzles: slow idle turn with a gentle tilt wobble
      for (let i = 0; i < S.rubiks.length; i++) {
        const rk = S.rubiks[i];
        rk.grp.rotation.y += rk.spin * dt;
        rk.grp.rotation.x = rk.baseX + Math.sin(t * 0.5 + rk.phase) * 0.05;
      }

      // Camera: blend of the overview and the dock poses, then damped.
      const f = (!still && frameRef?.current?.()) || IDLE_FRAME;
      let docked = 0;
      S.targetPos.set(0, 0, 0);
      S.targetLook.set(0, 0, 0);
      for (let i = 0; i < S.docks.length; i++) {
        const w = f.w[i] || 0;
        docked += w;
        S.targetPos.addScaledVector(S.docks[i].pos, w);
        S.targetLook.addScaledVector(S.docks[i].look, w);
      }
      const free = Math.max(0, 1 - docked);
      S.targetPos.addScaledVector(S.overview.pos, free);
      S.targetLook.addScaledVector(S.overview.look, free);
      S.targetPos.z += (f.lift || 0) * 0.85;
      S.docked = docked;

      // A wall object in focus overrides the scroll pose until scroll moves.
      if (S.focus && (docked > 0.05 || Math.abs((f.lift || 0) - S.focusLift) > 0.05)) release();
      if (S.hover && docked >= 0.05) setHover(null);
      if (S.focus) {
        const o = WALL[S.focus];
        const d = Math.max(o.h / (0.66 * 2 * TAN), o.w / (0.85 * 2 * TAN * camera.aspect));
        S.targetLook.copy(o.center);
        S.targetPos.copy(o.center).z += d;
      }
      for (const id in WALL) {
        const o = WALL[id];
        o.hl += ((S.hover === id ? 1 : 0) - o.hl) * (1 - Math.exp(-dt * 10));
        o.apply(o.hl);
      }

      // A little mouse parallax, only while looking at the whole desk.
      const par = S.focus ? 0 : free;
      S.mouse.lerp(S.mouseTarget, 1 - Math.exp(-dt * 5));
      S.targetPos.x  += S.mouse.x * 0.26 * par;
      S.targetPos.y  += S.mouse.y * 0.13 * par;
      S.targetLook.x += S.mouse.x * 0.07 * par;

      const k = S.snap ? 1 : 1 - Math.exp(-dt * LAMBDA);
      S.snap = false;
      camera.position.lerp(S.targetPos, k);
      S.currentLook.lerp(S.targetLook, k);
      // Settle exactly, so docked text is not left a fraction of a pixel off.
      if (camera.position.distanceToSquared(S.targetPos) < 1e-9) {
        camera.position.copy(S.targetPos);
        S.currentLook.copy(S.targetLook);
      }
      camera.lookAt(S.currentLook);

      // Per-screen glow follows how docked each monitor is.
      for (let i = 0; i < S.screens.length; i++) {
        const w = f.w[i] || 0;
        S.screens[i].glowMat.opacity  = 0.014 + w * 0.02 + Math.sin(t * 1.9 + i * 1.4) * 0.006;
        S.screens[i].glareMat.opacity = 0.03 * (1 - docked);
        S.monLights[i].intensity      = 1.3 + w * 1.0;
      }

      overheadLight.intensity = 8.0 + Math.sin(t * 0.42) * 0.2;

      renderer.render(scene, camera);
      cssRenderer.render(cssScene, camera);
    };

    const start = () => {
      if (still || S.running || S.disposed || !S.inView || document.hidden) return;
      S.running = true;
      S.last = performance.now();
      S.raf = requestAnimationFrame(tick);
    };
    const stop = () => {
      S.running = false;
      cancelAnimationFrame(S.raf);
    };
    const renderStill = () => { S.snap = true; tick(performance.now()); };
    S.renderStill = renderStill;

    // ══════════════════════════════════════════════════
    // EVENTS + LIFECYCLE
    // ══════════════════════════════════════════════════
    const onPointerMove = (e) => {
      const rect = mount.getBoundingClientRect();
      S.mouseTarget.set(
        ((e.clientX - rect.left) / rect.width)  *  2 - 1,
        ((e.clientY - rect.top)  / rect.height) * -2 + 1,
      );
      setHover(pick(e));
    };
    const onPointerLeave = () => setHover(null);
    const onClick = (e) => {
      const id = pick(e);
      if (!S.focus) { if (id) focus(id); return; }
      if (id === S.focus) emitWall({ type: 'open', id });
      else release();
    };
    const onKey = (e) => { if (e.key === 'Escape') release(); };
    if (!still) {
      mount.addEventListener('pointermove', onPointerMove, { passive: true });
      mount.addEventListener('pointerleave', onPointerLeave);
      mount.addEventListener('click', onClick);
      window.addEventListener('keydown', onKey);
      window.addEventListener('desk:wall-release', release);
    }

    // Focusing something inside a screen can make the browser scroll the
    // clipped DOM layer to "reveal" it, which would slide every monitor's
    // content off its monitor. Pin it back.
    const cssEl = cssRenderer.domElement;
    const onCssScroll = () => { cssEl.scrollTop = 0; cssEl.scrollLeft = 0; };
    cssEl.addEventListener('scroll', onCssScroll);

    const ro = new ResizeObserver(() => {
      const w = mount.clientWidth, h = mount.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      cssRenderer.setSize(w, h);
      computePoses(w, h);
      S.snap = true;
      if (still) renderStill();
    });
    ro.observe(mount);

    // Only render while the stage is on screen and the tab is visible.
    const io = new IntersectionObserver(([entry]) => {
      S.inView = entry.isIntersecting;
      if (S.inView) start(); else stop();
    }, { rootMargin: '120px' });
    io.observe(mount);
    const onVisibility = () => { if (document.hidden) stop(); else start(); };
    document.addEventListener('visibilitychange', onVisibility);

    if (still) renderStill(); else start();
    mount.dataset.ready = 'true';
    onScreens?.(screenEls);

    return () => {
      S.disposed = true;
      stop();
      onScreens?.(null);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      mount.removeEventListener('pointermove', onPointerMove);
      mount.removeEventListener('pointerleave', onPointerLeave);
      mount.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('desk:wall-release', release);
      mount.style.cursor = '';
      cssEl.removeEventListener('scroll', onCssScroll);
      delete mount.dataset.ready;

      S.steamPuffs.length = 0;
      S.rubiks.length = 0;
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
            if (m.map) m.map.dispose();
            m.dispose();
          });
        }
        if (o.isLight && o.dispose) o.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
      if (mount.contains(cssEl)) mount.removeChild(cssEl);
    };
  }, [mode, frameRef, onScreens, onFail]);

  return <div ref={mountRef} className="desk-mount" />;
}
