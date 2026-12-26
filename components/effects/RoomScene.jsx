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
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mumbaiHour, daylight } from '@/lib/mumbai';
import { gpuPace, IDLE_GAP } from '@/lib/gpu-pace';
import { SCREEN_ORDER, PERSON } from '@/lib/content';
import { FACE, drawFace, faceImage, pocketRect } from '@/components/desk/pocket';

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
// The longest the still waits for the models before the live room shows.
const READY_CAP = 4000;
// The desk has three zones: hobbies on the left, work in the middle, personal
// things on the right. The mug sits in the personal zone.
const MUG_X = 2.64, MUG_Z = 1.06;
// The cabinet on the right wall: books on the left of each board, the
// trophy shelf to the right of them. x and z of its middle, then the tops
// of the two boards.
// Its right end stops short of the wall, clear of the poster above it.
const SHELF_X = 4.78, SHELF_Z = -1.8, SHELF_LOW = 1.874, SHELF_HIGH = 2.974;

// Canvas text uses the page's own typeface (next/font sets --font-mona).
const fontStack = () =>
  (typeof document !== 'undefined' && getComputedStyle(document.documentElement).getPropertyValue('--font-mona').trim())
  || '"Mona Sans", system-ui, sans-serif';
const monoStack = () =>
  (typeof document !== 'undefined' && getComputedStyle(document.documentElement).getPropertyValue('--font-geist-mono').trim())
  || '"Geist Mono", ui-monospace, monospace';
// Redraw once the web fonts are in, so canvas text does not stay in a fallback face.
const whenFonts = (fn) => {
  if (typeof document === 'undefined' || !document.fonts) return;
  document.fonts.ready.then(fn).catch(() => {});
};

// Space kept clear around a docked screen, in CSS px. Docked, the screen is the
// whole page: the floating nav and the switcher step aside (body.desk-docked).
const DOCK_MARGIN = { top: 10, bottom: 10, side: 10 };

const IDLE_FRAME = { w: [0, 0, 0], lift: 0 };

// The room's soft reflections for the metals and models, baked (scripts/desk-bake.mjs):
// made here instead, their shaders alone froze the page for half a second.
const ENV_W = 384, ENV_H = 512;
async function loadRoomEnv() {
  const res = await fetch('/models/room-env.bin');
  if (!res.ok) throw new Error(`room-env ${res.status}`);
  const planes = new Uint16Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const n = ENV_W * ENV_H, px = new Uint16Array(n * 4);
  for (let i = 0; i < n; i++) { px[i * 4] = planes[i]; px[i * 4 + 1] = planes[n + i]; px[i * 4 + 2] = planes[2 * n + i]; px[i * 4 + 3] = 0x3c00; }
  const tex = new THREE.DataTexture(px, ENV_W, ENV_H, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.mapping = THREE.CubeUVReflectionMapping;
  tex.colorSpace = THREE.LinearSRGBColorSpace;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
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

  if (type === '3x3' || type === '2x2' || type === '4x4') {
    const N  = type === '2x2' ? 2 : type === '4x4' ? 4 : 3;
    const cs = N === 2 ? 0.07 : N === 4 ? 0.042 : 0.052; // cubie edge
    const p  = cs + 0.006;                                // cubie pitch (gap = 0.006)
    const half = (N - 1) / 2;
    const cubieGeo = new RoundedBoxGeometry(cs, cs, cs, 3, 0.008);
    const tileGeo  = roundedRectGeo(cs * 0.76, cs * 0.76, cs * 0.14);
    const COL = { px: 0x1f5fd0, nx: 0x1fa64a, py: 0xf6f6f6, ny: 0xffd21f, pz: 0xd11a1a, nz: 0xff7a1a };
    const faces = [
      ['px', [1, 0, 0]], ['nx', [-1, 0, 0]], ['py', [0, 1, 0]],
      ['ny', [0, -1, 0]], ['pz', [0, 0, 1]], ['nz', [0, 0, -1]],
    ];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) {
      // -1 / +1 on an outer layer, 0 inside: only outer layers carry stickers.
      const side = (v) => (v === 0 ? -1 : v === N - 1 ? 1 : 0);
      const x = side(i), y = side(j), z = side(k);
      if (!x && !y && !z) continue;
      const cx = (i - half) * p, cy = (j - half) * p, cz = (k - half) * p;
      const cubie = new THREE.Mesh(cubieGeo, plasticMat);
      cubie.position.set(cx, cy, cz);
      cubie.castShadow = true;
      g.add(cubie);
      faces.forEach(([key, n]) => {
        if ((n[0] && n[0] === x) || (n[1] && n[1] === y) || (n[2] && n[2] === z)) {
          const tile = new THREE.Mesh(tileGeo, sticker(COL[key]));
          tile.position.set(cx + n[0] * (cs / 2 + 0.001), cy + n[1] * (cs / 2 + 0.001), cz + n[2] * (cs / 2 + 0.001));
          if (n[0]) tile.rotation.y = n[0] * Math.PI / 2;
          else if (n[1]) tile.rotation.x = -n[1] * Math.PI / 2;
          else if (n[2] < 0) tile.rotation.y = Math.PI;
          g.add(tile);
        }
      });
    }
    g.userData.size = N * p;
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
//           'pocket'  phones and tablets: the same room, its monitors drawn as pictures
//                     (no DOM layer), looked round by swiping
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
//             'sit'     pocket: a tap on monitor number `index`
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
    let W = mount.clientWidth || 1, H = mount.clientHeight || 1;
    const still = mode === 'still';
    const pocket = mode === 'pocket';
    const lite  = mode !== 'pinned' || (navigator.hardwareConcurrency || 8) <= 4;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      onFail?.();
      return;
    }
    // The monitors' text is DOM (CSS3D), so it stays sharp at any GL resolution;
    // the GL layer is the dark room and objects, so 1.5x is plenty, and the
    // tick below steps it down on GPUs that cannot hold the frame rate.
    const PR_MAX = Math.min(window.devicePixelRatio || 1, 1.5);
    const PR_MIN = Math.min(PR_MAX, 0.75);
    let pixelRatio = PR_MAX;
    renderer.debug.checkShaderErrors = process.env.NODE_ENV !== 'production'; // asking after each one holds the page up
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(W, H);
    renderer.shadowMap.enabled     = !lite;
    renderer.shadowMap.type        = THREE.PCFShadowMap;
    // The overhead light's shadow is a cube map, six extra passes over every
    // shadow caster. The room barely moves, so shadows are drawn on demand
    // (shadowsFor) instead of every frame.
    renderer.shadowMap.autoUpdate  = false;
    renderer.shadowMap.needsUpdate = true;
    let shadowUntil = 0; // scene time until which shadows redraw every frame
    const shadowsFor = (seconds) => {
      renderer.shadowMap.needsUpdate = true;
      shadowUntil = Math.max(shadowUntil, S.t + seconds);
    };
    renderer.toneMapping           = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure   = 2.6;
    renderer.outputColorSpace      = THREE.SRGBColorSpace;
    renderer.domElement.className  = 'desk-gl';
    renderer.domElement.setAttribute('aria-hidden', 'true');

    // DOM layer first so it sits under the canvas.
    const cssRenderer = pocket ? null : new CSS3DRenderer();
    if (cssRenderer) {
      cssRenderer.setSize(W, H);
      cssRenderer.domElement.className = 'desk-css';
      mount.appendChild(cssRenderer.domElement);
    }
    mount.appendChild(renderer.domElement);

    // Everything printed in the room is drawn on canvases sized for a big monitor. On a
    // phone they are smaller, about a texel to a pixel up close: a third of the memory.
    const PAPER = pocket ? 0.6 : 1;
    const paper = (cv, w, h) => {
      cv.width = Math.round(w * PAPER); cv.height = Math.round(h * PAPER);
      if (pocket) cv.getContext('2d').scale(cv.width / w, cv.height / h);
    };

    const scene  = new THREE.Scene();
    scene.fog    = new THREE.FogExp2(0x0a0e11, 0.026);
    scene.background = new THREE.Color(0x0a0e11);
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
      envMats:     [], // metals that get the room's reflections once it is built
      rubiks:      [],
      muSign: null,
      dustGeo: null, lampHalo: null,
      snap: true, inView: true,
      hover: null, focus: null, focusLift: 0, docked: 0,
      // pocket: how far the view was swiped sideways, and where in the frame its subject sits
      look: 0, lookMax: 0, overShift: 0, swiped: false, shift: new THREE.Vector2(), shiftTo: new THREE.Vector2(), dockShift: new THREE.Vector2(),
      disposed: false, raf: 0, running: false, last: 0, t: 0,
    };

    // Overview and dock poses depend on the stage's size, so they are rebuilt
    // on every resize. A docked screen always fits inside the margins.
    const computePoses = (w, h) => {
      const aspect = w / h;
      S.overview.pos.set(0, 2.45, THREE.MathUtils.clamp(MON_Z + 8.6 / (2 * TAN * aspect), 6.6, 9.6));

      if (pocket) {
        // Upright, one monitor and half of each neighbour: a swipe brings in the rest.
        const z = THREE.MathUtils.clamp(MON_Z + (aspect < 1 ? 4.5 : 8.6) / (2 * TAN * aspect), aspect < 1 ? 6.6 : 4.9, 9.6);
        S.overview.pos.set(0, 2.6, z);
        // The heading is along the foot: the desk moves up for it on a short
        // screen or a wide one. A phone on its side has no heading: down, clear of the header.
        S.overShift = aspect < 1 ? -Math.max(0, 0.07 * (760 - h) / 160) : h < 480 ? 0.05 : -0.06;
        S.lookMax = Math.max(0, 5.2 - (z - MON_Z) * TAN * aspect);
        const r = pocketRect(w, h);
        const d = (BEZEL_W * w) / (r.w * 2 * TAN * aspect);
        S.dockShift.set((r.x + r.w / 2) / w - 0.5, (r.y + r.h / 2) / h - 0.5);
        // From a little above, as you would sit, so the desk shows below the monitor.
        MONITORS.forEach((cfg, i) => {
          const nx = Math.sin(cfg.rotY), nz = Math.cos(cfg.rotY);
          S.docks[i].look.set(...cfg.pos);
          S.docks[i].pos.set(cfg.pos[0] + nx * d, cfg.pos[1] + d * 0.16, cfg.pos[2] + nz * d);
        });
        return;
      }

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
    const cssEl = cssRenderer?.domElement;

    // The room is built a group at a time, giving the page a turn between
    // groups (the hero may still be on screen, and moving): built in one go it
    // held a frame for a fifth of a second. Leaving while half built is fine:
    // the build stops at its next pause, and the cleanup below disposes of
    // whatever the scene holds by then. `stopRoom` is filled in at the end,
    // with everything that listens or ticks.
    const breathe = async () => {
      await (window.scheduler?.yield?.() ?? new Promise((r) => setTimeout(r, 0)));
      return !S.disposed;
    };
    let stopRoom = () => {};
    const build = async () => {
    if (!await breathe()) return; // not in the same task as the renderer

    // ══════════════════════════════════════════════════
    // LIGHTING — rebuilt for visibility
    // ══════════════════════════════════════════════════

    // Base ambient: the room is dark but not black, and warm, like a lamp-lit room at night.
    const ambient = new THREE.AmbientLight(0x221c18, 6.0);
    const hemi = new THREE.HemisphereLight(0x2a221c, 0x0a0806, 3.0);
    scene.add(ambient, hemi);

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

    const camFill = new THREE.PointLight(0x3a3028, 4.5, 18, 1.2);
    camFill.position.set(0, 3.2, 6.0);
    scene.add(camFill);

    // Faint rim from the back wall, so the monitors separate from it.
    const rimLight = new THREE.PointLight(0x4a3a30, 2.2, 12, 1.4);
    rimLight.position.set(0, 3.5, -3.6);
    scene.add(rimLight);

    // Mumbai time sets the room. By day, cool light from a window off to the
    // left and the lamp starts off; by night the room is the lamp and the three
    // screens. Checked once a minute; clicking the lamp still switches it.
    const windowLight = new THREE.DirectionalLight(0xdbe6ec, 0);
    windowLight.position.set(-6, 5, 3);
    scene.add(windowLight);
    const NIGHT = { amb: new THREE.Color(0x221c18), sky: new THREE.Color(0x0a0e11) };
    const DAY = { amb: new THREE.Color(0x4e5a62), sky: new THREE.Color(0x121a20) };
    const setDaylight = (k) => {
      ambient.color.lerpColors(NIGHT.amb, DAY.amb, k);
      ambient.intensity = 6 + 2 * k;
      hemi.intensity = 3 + 1.5 * k;
      windowLight.intensity = 1.8 * k;
      scene.background.lerpColors(NIGHT.sky, DAY.sky, k);
      scene.fog.color.copy(scene.background);
      S.monK = 1.45 - 0.45 * k; // the screens light the room more at night
      const isDay = k > 0.5;
      if (S.isDay !== isDay) {
        const first = S.isDay === undefined;
        S.isDay = isDay;
        S.lampOn = isDay ? 0 : 1;
        if (first) S.lampK = S.lampOn; // at dusk it eases on instead
      }
    };

    // The devil's own light. It is the room's colour, not its headline, so it
    // is kept low (the tick below breathes and flickers it around these values).
    // MUK scales it with the sign's size (the tick sets the intensity).
    const MUK = 1.45;
    const muGlow = new THREE.PointLight(0xff1010, 2.1 * MUK, 9.5, 1.7);
    muGlow.position.set(0, 4.46, -4.0);
    scene.add(muGlow);

    const muWallSpill = new THREE.PointLight(0xff3030, 0.6, 7.0, 2.1);
    muWallSpill.position.set(0, 2.55, -2.65);
    scene.add(muWallSpill);


    // ══════════════════════════════════════════════════
    // FLOOR — dark, slightly polished concrete
    // ══════════════════════════════════════════════════
    const floorGeo = new THREE.PlaneGeometry(22, 22);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0a0e11, roughness: 0.42, metalness: 0.25,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // ══════════════════════════════════════════════════
    // WALLS
    // ══════════════════════════════════════════════════
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e2428, roughness: 1.0 });

    const addWall = (w, h, x, y, z, ry) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
      m.position.set(x, y, z); m.rotation.y = ry;
      m.receiveShadow = true; scene.add(m);
    };
    addWall(22, 10, 0,   5, -4.6, 0);
    addWall(16, 10, -5.6, 5, 2.4, Math.PI / 2);
    addWall(16, 10,  5.6, 5, 2.4, -Math.PI / 2);

    // A cool wash under the desk, so its edge reads against the floor.
    const deskLedLight = new THREE.PointLight(0x5cc8c4, 0.7, 3.5, 2.0);
    deskLedLight.position.set(0, DESK_Y - 0.08, 0.0);
    scene.add(deskLedLight);

    // The neon devil: its picture, glow and tubes, cut out ahead of time (scripts/desk-bake.mjs).
    const signTex = (name) => {
      const tex = new THREE.TextureLoader().load(`/photos/desk/${name}.webp`, () => { if (still) S.renderStill?.(); });
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
      return tex;
    };
    const muTex = signTex('sign'), muGlowTex = signTex('sign-glow'), muTubeTex = signTex('sign-tube');

    // The sign is the room's centrepiece: big, its feet clear of the centre
    // monitor's top edge as seen from the overview (y 2.85 on this wall).
    const MU_W = 2.08, MU_H = 2.976, MU_Y = 4.46;
    const muMat = new THREE.MeshBasicMaterial({
      map: muTex,
      transparent: true,
      opacity: 1.0,
      alphaTest: 0.03,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    const muMesh = new THREE.Mesh(new THREE.PlaneGeometry(MU_W, MU_H), muMat);
    muMesh.position.set(0, MU_Y, -4.518);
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
    const muTubeMesh = new THREE.Mesh(new THREE.PlaneGeometry(MU_W, MU_H), muTubeMat);
    muTubeMesh.position.set(0, MU_Y, -4.525);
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
    const muGlowPlate = new THREE.Mesh(new THREE.PlaneGeometry(MU_W * 1.17, MU_H * 1.13), muGlowPlateMat);
    muGlowPlate.position.set(0, MU_Y, -4.532);
    muGlowPlate.renderOrder = 5;
    scene.add(muGlowPlate);

    S.muSign = { mesh: muMesh, mat: muMat, glowMat: muGlowPlateMat, tubeMat: muTubeMat };

    const signFrame = new THREE.Mesh(
      new THREE.BoxGeometry(MU_W + 0.05, MU_H + 0.05, 0.03),
      new THREE.MeshStandardMaterial({
        color: 0x080a12,
        roughness: 0.92,
        metalness: 0.12,
        transparent: true,
        opacity: 0.07,
      }),
    );
    signFrame.position.set(0, MU_Y, -4.565);
    scene.add(signFrame);

    if (!await breathe()) return;

    // ══════════════════════════════════════════════════
    // DESK
    // ══════════════════════════════════════════════════
    const deskTopMat = new THREE.MeshStandardMaterial({
      color: 0x1c1408, roughness: 0.74, metalness: 0.05,
    });
    const deskLegMat = new THREE.MeshStandardMaterial({
      color: 0x181c24, roughness: 0.6, metalness: 0.55,
    });

    const deskTop = new THREE.Mesh(new RoundedBoxGeometry(8.8, 0.072, 2.9, 3, 0.012), deskTopMat);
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
    // CLICKABLE THINGS ON THE DESK
    // ══════════════════════════════════════════════════
    // Each gets an invisible box to raycast against (real meshes are too thin to
    // hit reliably). id -> { proxies, center, radius, node, hl, apply }.
    const PICK = {};
    const pickMat = new THREE.MeshBasicMaterial({ visible: false });
    // `normal` and `dist`: come in square along this direction from this far,
    // instead of leaning in from the overview (flat things like the notes).
    const addPick = (id, { center, size, node = null, apply = null, normal = null, dist = 0 }) => {
      const proxy = new THREE.Mesh(new THREE.BoxGeometry(...size), pickMat);
      proxy.position.copy(center);
      proxy.userData.pickId = id;
      scene.add(proxy);
      const e = PICK[id] || (PICK[id] = {
        id, proxies: [], center: center.clone(), radius: Math.max(...size), node,
        base: node ? node.scale.clone() : null, hl: 0, react: -1, apply, normal, dist,
      });
      e.proxies.push(proxy);
      return e;
    };

    // ══════════════════════════════════════════════════
    // KEYBOARD (centre, on the mat). A click opens the console.
    // ══════════════════════════════════════════════════
    const kbBodyMat = new THREE.MeshStandardMaterial({ color: 0x151312, roughness: 0.82, metalness: 0.18 });
    const kbKeyMat  = new THREE.MeshStandardMaterial({ color: 0x24201d, roughness: 0.88, metalness: 0.06 });
    const kbGlowMat = new THREE.MeshStandardMaterial({
      color: 0x24201d, roughness: 0.88,
      emissive: new THREE.Color(0x5cc8c4), emissiveIntensity: 0.45,
    });
    const kbFnMat = new THREE.MeshStandardMaterial({
      color: 0x24201d, roughness: 0.88,
      emissive: new THREE.Color(0xffe2c8), emissiveIntensity: 0.12,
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

    const keyAt = Array.from({ length: ROWS }, () => []);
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
        keyAt[r][c] = key;
      }
    }

    // Space bar
    const spaceBar = new THREE.Mesh(new THREE.BoxGeometry(0.56, KH, KD), kbKeyMat);
    spaceBar.position.set(kbX + 0.02, DESK_Y + 0.042 + KH / 2, kStartZ + (ROWS - 0.5) * (KD + 0.011));
    scene.add(spaceBar);

    // The keyboard types along with you: a key you press anywhere on the page
    // dips and lights on the desk (by its code, so any layout lands on the
    // same place). Nothing is kept; the tick fades each one out.
    const KEY_ROWS = [
      'Backquote Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal Backspace Delete',
      'Tab KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Backslash PageUp',
      'CapsLock KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote Enter - PageDown',
      'ShiftLeft KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash ShiftRight - ArrowUp End',
      'ControlLeft MetaLeft AltLeft - - - - - - - AltRight ControlRight ArrowLeft ArrowDown ArrowRight',
    ];
    const kbCodes = { Space: spaceBar };
    KEY_ROWS.forEach((row, r) => row.split(' ').forEach((code, c) => { if (code !== '-' && keyAt[r][c]) kbCodes[code] = keyAt[r][c]; }));
    const kbFlashMat = new THREE.MeshStandardMaterial({ color: 0x24201d, roughness: 0.88, emissive: new THREE.Color(0x5cc8c4), emissiveIntensity: 0 });
    S.kbLit = new Set();
    S.pressKey = (code) => {
      const k = kbCodes[code];
      if (!k) return;
      const u = k.userData;
      if (!u.flash) { u.base = k.material; u.flash = kbFlashMat.clone(); u.y0 = k.position.y; }
      k.material = u.flash;
      u.t0 = S.t;
      S.kbLit.add(k);
    };

    // Wide keys (shift, backspace, enter)
    [
      [kStartX + 14 * (KW + 0.011) + 0.04, DESK_Y + 0.042 + KH / 2, kStartZ + 2 * (KD + 0.011), 0.17, KH, KD, kbGlowMat],
      [kStartX - 0.04,                       DESK_Y + 0.042 + KH / 2, kStartZ + 3 * (KD + 0.011), 0.17, KH, KD, kbKeyMat],
    ].forEach(([x, y, z, w, h, d, m]) => {
      const wideKey = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      wideKey.position.set(x, y, z);
      scene.add(wideKey);
    });

    // No point light for the keyboard's glow (nor the mirror cube, the coffee or
    // the Pi's LED): every light is evaluated for every pixel of every lit
    // material, and these reached less than 1.5 units. Their glow is emissive.
    addPick('keyboard', {
      center: new THREE.Vector3(kbX, DESK_Y + 0.05, kbZ), size: [1.76, 0.12, 0.64],
      apply: (hl) => { kbGlowMat.emissiveIntensity = 0.45 + hl * 0.9; kbFnMat.emissiveIntensity = 0.12 + hl * 0.5; },
    });

    if (!await breathe()) return;

    // ══════════════════════════════════════════════════
    // FOREGROUND MOUSE + MOUSEPAD
    // ══════════════════════════════════════════════════
    const deskSurf = DESK_Y + 0.036;
    {
      const MX = 1.48, MZ = 0.95;

      // The desk mat: Jay's real one is Old Trafford at night, with the ground's
      // coordinates printed in the corner. It runs under the keyboard and mouse.
      const MAT_W = 3.0, MAT_D = 0.92, MAT_X = 0.36, MAT_Z = 0.96;
      const pc = document.createElement('canvas');
      const MAT_PX = [2048, Math.round(2048 * (MAT_D / MAT_W))];
      paper(pc, ...MAT_PX);
      const drawMat = () => {
        const c = pc.getContext('2d'), [w, h] = MAT_PX;
        c.fillStyle = '#0b0a0a'; c.fillRect(0, 0, w, h);
        // Stands: tiers of seats rising to a roof line, lit red from the pitch.
        const sky = c.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#120c0c'); sky.addColorStop(0.55, '#3a0d0b'); sky.addColorStop(0.78, '#170707'); sky.addColorStop(1, '#0b0a0a');
        c.fillStyle = sky; c.fillRect(0, 0, w, h);
        c.strokeStyle = 'rgba(218,41,28,0.42)'; c.lineWidth = 3;
        for (let r = 0; r < 14; r++) {
          const y = h * 0.2 + r * h * 0.032;
          c.beginPath();
          c.moveTo(0, y + 30);
          c.quadraticCurveTo(w / 2, y - 26, w, y + 30);
          c.stroke();
        }
        // Floodlight dots along the roof.
        c.fillStyle = 'rgba(255,236,214,0.9)';
        for (let i = 0; i < 46; i++) { c.beginPath(); c.arc(40 + i * (w - 80) / 45, h * 0.15 + Math.sin(i / 45 * Math.PI) * -18, 3.5, 0, Math.PI * 2); c.fill(); }
        // The pitch, in perspective.
        c.fillStyle = '#123018';
        c.beginPath(); c.moveTo(w * 0.08, h * 0.86); c.lineTo(w * 0.92, h * 0.86); c.lineTo(w * 0.78, h * 0.66); c.lineTo(w * 0.22, h * 0.66); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2; c.stroke();
        c.beginPath(); c.moveTo(w / 2, h * 0.66); c.lineTo(w / 2, h * 0.86); c.stroke();
        // Print in the corners, as on the real mat.
        c.fillStyle = 'rgba(230, 236, 238,0.88)';
        c.font = `700 46px ${fontStack()}`;
        if ('letterSpacing' in c) c.letterSpacing = '6px';
        c.fillText('OLD TRAFFORD', 64, h - 48);
        c.font = `500 40px ${monoStack()}`;
        if ('letterSpacing' in c) c.letterSpacing = '0px';
        c.textAlign = 'right';
        c.fillText('53.4631° N   |   2.2913° W', w - 64, h - 48);
        c.textAlign = 'left';
        // Stitched edge.
        c.strokeStyle = 'rgba(230, 236, 238,0.28)'; c.lineWidth = 5; c.setLineDash([16, 10]);
        c.strokeRect(14, 14, w - 28, h - 28); c.setLineDash([]);
      };
      drawMat();
      const matTex = new THREE.CanvasTexture(pc);
      matTex.colorSpace = THREE.SRGBColorSpace;
      matTex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
      whenFonts(() => { drawMat(); matTex.needsUpdate = true; });
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(MAT_W, 0.008, MAT_D),
        new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.95, emissive: 0xffffff, emissiveMap: matTex, emissiveIntensity: 0.38 }),
      );
      pad.position.set(MAT_X, deskSurf + 0.004, MAT_Z);
      pad.receiveShadow = true;
      scene.add(pad);
      // Only the strip of mat not under the keyboard or mouse is a target.
      addPick('mat', { center: new THREE.Vector3(MAT_X, deskSurf + 0.01, MAT_Z + MAT_D / 2 - 0.1), size: [MAT_W, 0.03, 0.2] });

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
        new THREE.MeshStandardMaterial({ color: 0x2c2826, roughness: 0.35, metalness: 0.25 }),
      );
      shell.castShadow = true;
      mouse.add(shell);

      const ringGeo = new THREE.TorusGeometry(0.99, 0.035, 6, 72);
      ringGeo.rotateX(Math.PI / 2);
      ringGeo.translate(0, 0.16, 0);
      const ring = new THREE.Mesh(shape(ringGeo), new THREE.MeshBasicMaterial({ color: 0x5cc8c4 }));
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
        new THREE.MeshStandardMaterial({ color: 0x3a3532, roughness: 0.6, emissive: new THREE.Color(0x5cc8c4), emissiveIntensity: 0.6 }),
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(0, MH * 0.86, -ML * 0.42);
      mouse.add(wheel);

      mouse.position.set(MX, deskSurf + 0.008 + MH * 0.15, MZ);
      mouse.rotation.y = -0.5; // angled so its length reads from the overview
      scene.add(mouse);
      addPick('mouse', { center: new THREE.Vector3(MX, deskSurf + 0.05, MZ), size: [0.28, 0.12, 0.3], node: mouse });
    }

    if (!await breathe()) return;

    // ══════════════════════════════════════════════════
    // LEFT ZONE: hobbies. A cube tower like the ones at home, the mirror cube,
    // and the table tennis bat (further down).
    // ══════════════════════════════════════════════════
    {
      const STACK_X = -3.9, STACK_Z = 0.3, K = 1.3;
      const tower = new THREE.Group();
      let y = 0;
      // Each cube turned to show different faces, so the tower reads as three puzzles.
      [['4x4', 0.1], ['3x3', Math.PI / 2 - 0.25], ['2x2', Math.PI + 0.3]].forEach(([type, turn]) => {
        const cube = makeRubiks(type);
        const s = cube.userData.size;
        cube.position.y = y + s / 2;
        cube.rotation.y = turn;
        cube.traverse((o) => { if (o.isMesh) o.castShadow = true; });
        tower.add(cube);
        y += s + 0.004;
      });
      tower.scale.setScalar(K);
      tower.position.set(STACK_X, deskSurf, STACK_Z);
      tower.rotation.y = 0.45;
      scene.add(tower);
      // The top cube turns slowly, like one somebody just put down.
      S.rubiks.push({ grp: tower.children[2], spin: 0.18, baseX: 0, phase: 0 });
      addPick('cubes', { center: new THREE.Vector3(STACK_X, deskSurf + (y * K) / 2, STACK_Z), size: [0.32, y * K + 0.04, 0.32], node: tower });

      const mirror = makeRubiks('mirror');
      mirror.scale.setScalar(1.35);
      mirror.position.set(-3.22, deskSurf + 0.13, 1.16);
      mirror.rotation.set(0.12, 0.7, 0);
      mirror.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      scene.add(mirror);
      S.rubiks.push({ grp: mirror, spin: 0.11, baseX: 0.12, phase: 1.2 });
      addPick('mirror', { center: new THREE.Vector3(-3.22, deskSurf + 0.13, 1.16), size: [0.3, 0.3, 0.3], node: mirror });

      // Warm key light so the mirror tiles catch something as they turn.
    }

    // ══════════════════════════════════════════════════
    // DESK ACCESSORIES — personality elements
    // ══════════════════════════════════════════════════

    if (!await breathe()) return;

    // ══════════════════════════════════════════════════
    // RIGHT ZONE: personal. Fuel (black coffee or a white Monster), the camera,
    // the Lions Club pin, the plant and the lamp.
    // ══════════════════════════════════════════════════
    // Matte black mug of black coffee, with steam.
    // Turned from one profile: a foot rounded under, a wall 6 mm thick and a
    // rolled rim, so it is a ceramic mug and not a tube. Handle: a D swept
    // round a curve. The coffee sits a little under the rim and catches light.
    {
      const mugMat = new THREE.MeshStandardMaterial({ color: 0x151312, roughness: 0.5, metalness: 0.05, side: THREE.DoubleSide });
      const P = [
        [0, 0], [0.07, 0], [0.079, 0.003], [0.083, 0.012], [0.086, 0.06], [0.088, 0.15], [0.0885, 0.184],
        [0.0868, 0.1898], [0.0845, 0.1892], [0.0826, 0.184], [0.0818, 0.15], [0.0795, 0.05], [0.074, 0.02], [0.06, 0.014], [0, 0.014],
      ].map(([r, y]) => new THREE.Vector2(r, y));
      const mugG = new THREE.Group();
      const body = new THREE.Mesh(new THREE.LatheGeometry(P, 64), mugMat);
      body.castShadow = true; body.receiveShadow = true;
      mugG.add(body);
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.084, 0.158, 0), new THREE.Vector3(0.122, 0.162, 0), new THREE.Vector3(0.142, 0.13, 0),
        new THREE.Vector3(0.14, 0.072, 0), new THREE.Vector3(0.118, 0.046, 0), new THREE.Vector3(0.083, 0.044, 0),
      ]);
      const hndl = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.0105, 14, false), mugMat);
      hndl.scale.z = 1.25;
      hndl.castShadow = true;
      mugG.add(hndl);
      const coffee = new THREE.Mesh(
        new THREE.CircleGeometry(0.0815, 64),
        new THREE.MeshStandardMaterial({ color: 0x0b0503, roughness: 0.06, metalness: 0.0 }),
      );
      coffee.rotation.x = -Math.PI / 2;
      coffee.position.y = 0.168;
      mugG.add(coffee);
      mugG.position.set(MUG_X, DESK_Y, MUG_Z);
      scene.add(mugG);
    }


    // A white Monster (Ultra, zero sugar) beside it, built to a real 355 ml can:
    // 66.2 mm body, 122.7 mm tall, a necked shoulder up to a 202 end (54 mm).
    // Profiles are in millimetres; MM scales them to the scene, where the
    // 82 mm mug is 0.176 across.
    {
      const MM = 0.252 / 122.7;
      const v = (r, y) => new THREE.Vector2(r * MM, y * MM);
      const WALL_LO = 8, WALL_HI = 104, R = 33.1;

      // The printed wall wraps 360°: 1024 px is the 208 mm circumference.
      const cc = document.createElement('canvas');
      paper(cc, 1024, 480);
      const c = cc.getContext('2d');
      const drawCan = () => {
        const g = c.createLinearGradient(0, 0, 0, 480);
        g.addColorStop(0, '#e9e8e4'); g.addColorStop(0.5, '#f7f6f3'); g.addColorStop(1, '#e4e3df');
        c.fillStyle = g; c.fillRect(0, 0, 1024, 480);
        // Three torn claw marks, front and centre: silver with a darker edge,
        // each a ragged blade that narrows to a point.
        const claw = (x0, top, len, w, seed) => {
          c.beginPath();
          const n = 7;
          for (let i = 0; i <= n; i++) {
            const t = i / n, y = top + t * len;
            const jag = (i % 2 ? 1 : -1) * w * 0.32 * (1 - t) + Math.sin(seed + i) * 3;
            c.lineTo(x0 - w * (1 - t * 0.85) / 2 + jag + t * 10, y);
          }
          for (let i = n; i >= 0; i--) {
            const t = i / n, y = top + t * len;
            const jag = (i % 2 ? -1 : 1) * w * 0.22 * (1 - t) + Math.cos(seed + i) * 3;
            c.lineTo(x0 + w * (1 - t * 0.85) / 2 + jag + t * 10, y);
          }
          c.closePath();
          c.fillStyle = '#aeb2b8'; c.fill();
          c.lineWidth = 5; c.strokeStyle = '#555a61'; c.stroke();
        };
        claw(452, 70, 300, 46, 1);
        claw(512, 52, 336, 52, 2);
        claw(572, 74, 292, 44, 3);
        c.fillStyle = '#1d1d1f';
        c.font = `800 54px ${fontStack()}`;
        c.textAlign = 'center';
        c.fillText('ULTRA', 512, 432);
        c.font = `700 19px ${fontStack()}`;
        c.fillStyle = '#55585c';
        c.fillText('ZERO SUGAR', 512, 460);
        // The back: nutrition lines, a barcode and the volume, in grey.
        c.textAlign = 'left';
        c.fillStyle = '#9a9da1';
        for (let i = 0; i < 9; i++) c.fillRect(64, 120 + i * 18, 150 - (i * 37) % 60, 6);
        for (let x = 0, i = 0; x < 96; i++) { const w = 1 + ((i * 7) % 4); if (i % 2 === 0) c.fillRect(840 + x, 300, w, 70); x += w + 1; }
        c.font = `600 22px ${fontStack()}`;
        c.fillText('350 ml', 840, 400);
      };
      drawCan();
      const canTex = new THREE.CanvasTexture(cc);
      canTex.colorSpace = THREE.SRGBColorSpace;
      canTex.anisotropy = 4;
      whenFonts(() => { c.clearRect(0, 0, 1024, 480); drawCan(); canTex.needsUpdate = true; });

      const alu = new THREE.MeshStandardMaterial({ color: 0xd4d6d8, roughness: 0.28, metalness: 0.9, side: THREE.DoubleSide });
      const paint = new THREE.MeshStandardMaterial({ color: 0xf1f0ec, roughness: 0.3, metalness: 0.25, emissive: 0xffffff, emissiveIntensity: 0.06 });
      const can = new THREE.Group();

      const wall = new THREE.Mesh(
        new THREE.CylinderGeometry(R * MM, R * MM, (WALL_HI - WALL_LO) * MM, 48, 1, true),
        new THREE.MeshStandardMaterial({ map: canTex, roughness: 0.3, metalness: 0.25, emissive: 0xffffff, emissiveMap: canTex, emissiveIntensity: 0.06 }),
      );
      wall.position.y = ((WALL_LO + WALL_HI) / 2) * MM;
      wall.rotation.y = Math.PI - 0.5; // the claws toward the room
      wall.castShadow = true;
      can.add(wall);
      // Printed shoulder: the wall necks in from 66.2 mm to the 202 end.
      const neck = new THREE.Mesh(new THREE.LatheGeometry([
        v(R, WALL_HI), v(32.6, 108), v(30.4, 112.5), v(28.2, 116.5), v(27.3, 119),
      ], 48), paint);
      neck.castShadow = true;
      can.add(neck);
      // Bare aluminium: the rolled rim, the countersunk lid and the domed base.
      can.add(new THREE.Mesh(new THREE.LatheGeometry([
        v(27.3, 119), v(27.5, 121.6), v(27, 122.7), v(26.2, 122.2), v(25.6, 119.8), v(24.6, 118.6), v(0, 118.9),
      ], 48), alu));
      can.add(new THREE.Mesh(new THREE.LatheGeometry([
        v(0, 11), v(18, 7.5), v(24.5, 3), v(26.5, 0.4), v(28.2, 0), v(30.4, 1.6), v(32.4, 5), v(R, WALL_LO),
      ], 48), alu));
      // The tab, its rivet and the scored opening, pointing at the room.
      const top = new THREE.Group();
      top.position.y = 119.1 * MM;
      top.rotation.y = -0.5;
      const tab = new THREE.Mesh(new THREE.BoxGeometry(13 * MM, 0.7 * MM, 21 * MM), alu);
      tab.position.set(0, 0.6 * MM, -3 * MM);
      top.add(tab);
      const rivet = new THREE.Mesh(new THREE.CylinderGeometry(2.4 * MM, 2.4 * MM, 1.4 * MM, 12), alu);
      top.add(rivet);
      const score = new THREE.Mesh(
        new THREE.CircleGeometry(1, 20),
        new THREE.MeshStandardMaterial({ color: 0x9a9ea2, roughness: 0.4, metalness: 0.8 }),
      );
      score.rotation.x = -Math.PI / 2;
      score.scale.set(8 * MM, 11 * MM, 1);
      score.position.set(0, 0.1 * MM, 12 * MM);
      top.add(score);
      can.add(top);

      can.position.set(MUG_X + 0.3, deskSurf, MUG_Z - 0.2);
      scene.add(can);
      S.canGroup = can; // stands in until the scanned can loads
      addPick('fuel', { center: new THREE.Vector3(MUG_X + 0.14, DESK_Y + 0.17, MUG_Z - 0.1), size: [0.5, 0.36, 0.42] });
    }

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
        // A narrow column over the mug, not puffs wandering across the monitor.
        vx: (Math.random() - 0.5) * 0.0024,
        vz: (Math.random() - 0.5) * 0.0016,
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

    if (!await breathe()) return;

    // Plant (front corner of the right zone). A click makes it rustle.
    const plant = new THREE.Group();
    {
      const potMat  = new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 0.9 });
      const cactMat = new THREE.MeshStandardMaterial({ color: 0x2f5a2a, roughness: 0.82 });
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.105, 0.22, 16), potMat);
      pot.position.y = 0.11; plant.add(pot);
      const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.122, 0.122, 0.022, 40),
        new THREE.MeshStandardMaterial({ color: 0x1a1008, roughness: 1.0 }));
      soil.position.y = 0.221; plant.add(soil);
      const cactus = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.30, 32), cactMat);
      cactus.position.y = 0.37; plant.add(cactus);
      [-1, 1].forEach((side) => {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.030, 0.15, 24), cactMat);
        arm.rotation.z = side * 0.75;
        arm.position.set(side * 0.095, 0.44, 0);
        plant.add(arm);
      });
      plant.position.set(4.08, DESK_Y + 0.036, 1.14);
      plant.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      scene.add(plant);
      addPick('plant', { center: new THREE.Vector3(4.08, DESK_Y + 0.3, 1.14), size: [0.32, 0.56, 0.32], node: plant });
    }

    // Lions Club pin on a little display stand: blue enamel, gold rim, the L.
    // It stands on the trophy shelf, beside the cup.
    {
      const pc = document.createElement('canvas');
      paper(pc, 512, 512);
      const drawPin = () => {
        const c = pc.getContext('2d');
        c.clearRect(0, 0, 512, 512);
        c.fillStyle = '#d9b04a'; c.beginPath(); c.arc(256, 256, 250, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#1d3f8f'; c.beginPath(); c.arc(256, 256, 218, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#d9b04a'; c.lineWidth = 10; c.beginPath(); c.arc(256, 256, 150, 0, Math.PI * 2); c.stroke();
        c.fillStyle = '#f3c44a';
        c.font = `800 210px ${fontStack()}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('L', 256, 270);
        c.font = `700 40px ${fontStack()}`;
        // Lettering around the ring.
        const word = 'LIONS CLUBS · BOMBAY UPTOWN · ';
        for (let i = 0; i < word.length; i++) {
          const a = (i / word.length) * Math.PI * 2 - Math.PI / 2;
          c.save();
          c.translate(256 + Math.cos(a) * 184, 256 + Math.sin(a) * 184);
          c.rotate(a + Math.PI / 2);
          c.fillText(word[i], 0, 0);
          c.restore();
        }
      };
      drawPin();
      const pinTex = new THREE.CanvasTexture(pc);
      pinTex.colorSpace = THREE.SRGBColorSpace;
      pinTex.center.set(0.5, 0.5);
      pinTex.rotation = Math.PI / 2; // the cylinder cap's UVs turn it a quarter
      pinTex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
      whenFonts(() => { drawPin(); pinTex.needsUpdate = true; });
      const gold = new THREE.MeshStandardMaterial({ color: 0xd9b04a, roughness: 0.3, metalness: 0.85, emissive: 0x3a2a08, emissiveIntensity: 0.5 });
      const pin = new THREE.Group();
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, 0.014, 40),
        [gold, new THREE.MeshStandardMaterial({ map: pinTex, roughness: 0.35, metalness: 0.3, emissive: 0xffffff, emissiveMap: pinTex, emissiveIntensity: 0.3 }), gold],
      );
      disc.rotation.x = Math.PI / 2 - 0.5; // leaning back on the stand, face to the room
      disc.position.y = 0.11;
      pin.add(disc);
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.012, 0.09), new THREE.MeshStandardMaterial({ color: 0x1b1715, roughness: 0.7 }));
      stand.position.y = 0.006;
      pin.add(stand);
      const prop = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.12, 0.01), gold);
      prop.position.set(0, 0.06, -0.04);
      prop.rotation.x = -0.4;
      pin.add(prop);
      pin.position.set(SHELF_X + 0.5, SHELF_HIGH, SHELF_Z + 0.02);
      pin.rotation.y = -0.45;
      pin.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      scene.add(pin);
      S.envMats.push(gold);
      addPick('pin', { center: new THREE.Vector3(SHELF_X + 0.5, SHELF_HIGH + 0.1, SHELF_Z), size: [0.26, 0.26, 0.22], node: pin });
    }

    // Desk lamp at the right end, forward of the right monitor so the whole
    // of it stands clear in the overview. A click switches it.
    const LAMP = { x: 4.3, z: 0.08 };
    let lampLight, lampBulbMat;
    {
      const metal = new THREE.MeshStandardMaterial({ color: 0x8a8580, roughness: 0.35, metalness: 0.7, emissive: 0x1a1612, emissiveIntensity: 0.6 });
      const lamp = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 56), metal);
      base.position.y = 0.02; lamp.add(base);
      const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.8, 24), metal);
      arm1.position.set(0, 0.42, 0.08); arm1.rotation.x = 0.2; lamp.add(arm1);
      const joint = new THREE.Mesh(new THREE.SphereGeometry(0.03, 28, 18), metal);
      joint.position.set(0, 0.8, 0.16); lamp.add(joint);
      const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.56, 24), metal);
      arm2.position.set(-0.2, 0.84, 0.34); arm2.rotation.set(1.0, 0, 0.75); lamp.add(arm2);
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.2, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0x5cc8c4, roughness: 0.45, metalness: 0.3, emissive: 0x3a1206, emissiveIntensity: 0.6, side: THREE.DoubleSide }));
      head.position.set(-0.4, 0.78, 0.52); head.rotation.set(0.5, 0, 0.6); lamp.add(head);
      lampBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: new THREE.Color(0xffd9a0), emissiveIntensity: 2.4 });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 32, 20), lampBulbMat);
      bulb.position.set(-0.43, 0.73, 0.55); lamp.add(bulb);
      // A soft halo, so the bulb reads as lit from across the room.
      S.lampHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, color: 0xffc98a, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
      S.lampHalo.scale.set(0.42, 0.42, 1); S.lampHalo.position.set(-0.45, 0.71, 0.57); lamp.add(S.lampHalo);
      lamp.position.set(LAMP.x, DESK_Y + 0.036, LAMP.z);
      lamp.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      scene.add(lamp);
      S.lampGroup = lamp;
      lampLight = new THREE.SpotLight(0xffd9a0, 9, 3.2, 0.6, 0.6, 1.6);
      lampLight.position.set(LAMP.x - 0.43, DESK_Y + 0.75, LAMP.z + 0.55);
      lampLight.target.position.set(2.6, DESK_Y, 0.9);
      scene.add(lampLight, lampLight.target);
      addPick('lamp', { center: new THREE.Vector3(LAMP.x - 0.18, DESK_Y + 0.5, LAMP.z + 0.22), size: [0.6, 0.95, 0.7], node: lamp });
    }

    if (!await breathe()) return;

    // ══════════════════════════════════════════════════
    // SHELVES (RIGHT WALL)
    // ══════════════════════════════════════════════════
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x4a3526, roughness: 0.82, metalness: 0.0 });
    const bookPalette = [0x7a2b22, 0x2b3f5c, 0x4f5a2e, 0x9a7a3a, 0x3a3430, 0xcfc4b0];

    // An open cabinet: back, the side towards the room, a top, two boards.
    {
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.74, 0.02), new THREE.MeshStandardMaterial({ color: 0x241a13, roughness: 0.9 }));
      back.position.set(SHELF_X, 2.67, SHELF_Z - 0.16); back.receiveShadow = true; scene.add(back);
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.74, 0.34), shelfMat);
      side.position.set(SHELF_X - 0.71, 2.67, SHELF_Z); side.castShadow = true; scene.add(side);
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.048, 0.34), shelfMat);
      top.position.set(SHELF_X, 3.54, SHELF_Z); top.castShadow = true; scene.add(top);
      // A warm strip under the top and under the upper board, lighting what
      // stands below it: the cabinet is the brightest thing on that wall.
      const ledMat = new THREE.MeshBasicMaterial({ color: 0xffd7a0 });
      for (const y of [3.51, 2.92]) {
        const led = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.008, 0.02), ledMat);
        led.position.set(SHELF_X + 0.02, y, SHELF_Z + 0.12); scene.add(led);
      }
      const cabLight = new THREE.PointLight(0xffc98a, 2.4, 2.4, 2);
      cabLight.position.set(SHELF_X + 0.05, 3.42, SHELF_Z + 0.3);
      scene.add(cabLight);
    }
    [{ y: 1.85, bookCount: 5 }, { y: 2.95, bookCount: 4 }].forEach(({ y, bookCount }, si) => {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.048, 0.32), shelfMat);
      shelf.position.set(SHELF_X, y, SHELF_Z); shelf.castShadow = true; shelf.receiveShadow = true; scene.add(shelf);

      const bx0 = SHELF_X - 0.64;
      let bx = bx0;
      for (let b = 0; b < bookCount; b++) {
        const bh = 0.22 + Math.random() * 0.12;
        const bw = 0.055 + Math.random() * 0.038;
        const book = new THREE.Mesh(
          new THREE.BoxGeometry(bw, bh, 0.24),
          new THREE.MeshStandardMaterial({ color: bookPalette[(si * 3 + b) % bookPalette.length], roughness: 0.92 }),
        );
        book.position.set(bx + bw / 2, y + bh / 2 + 0.024, SHELF_Z);
        book.rotation.z = (Math.random() - 0.5) * 0.06;
        book.castShadow = true;
        scene.add(book); bx += bw + 0.016;
      }
      // Only the books: the trophy shelf beside them has its own picks.
      addPick('books', { center: new THREE.Vector3((bx0 + bx) / 2, y + 0.2, SHELF_Z), size: [bx - bx0 + 0.04, 0.42, 0.34] });
    });
    // Focus frames both boards of books.
    PICK.books.center.set(SHELF_X - 0.42, 2.45, SHELF_Z);
    PICK.books.radius = 0.75;

    if (!await breathe()) return;

    // ══════════════════════════════════════════════════
    // WALL POSTERS (back wall)
    // ══════════════════════════════════════════════════
    // Two framed prints either side of the devil. Left: an unfolded cube.
    // Right: the question the site hangs on. Self-lit but dimmed (0xd8d8d8)
    // so they read from the overview without out-glowing the monitors.
    const PW = 768, PH = 960;
    const posterTex = (draw) => {
      const pc = document.createElement('canvas');
      paper(pc, PW, PH);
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

    // The question, set as a print: paper-white type, one orange rule.
    const drawQuestion = (c) => {
      c.fillStyle = '#121A1F'; c.fillRect(0, 0, PW, PH);
      c.strokeStyle = 'rgba(230, 236, 238,0.16)'; c.lineWidth = 4;
      c.strokeRect(22, 22, PW - 44, PH - 44);
      const font = `760 112px ${fontStack()}`;
      c.font = font;
      if ('fontStretch' in c) c.fontStretch = 'expanded';
      const lines = [];
      let line = '';
      PERSON.question.split(' ').forEach((word) => {
        const next = line ? `${line} ${word}` : word;
        if (c.measureText(next).width > PW - 150 && line) { lines.push(line); line = word; }
        else line = next;
      });
      lines.push(line);
      const LH = 122;
      let y = (PH - lines.length * LH) / 2 + 90;
      c.fillStyle = '#E6ECEE';
      lines.forEach((l) => { c.fillText(l, 72, y); y += LH; });
      c.fillStyle = '#5CC8C4';
      c.fillRect(74, y - 30, 160, 12);
      if ('fontStretch' in c) c.fontStretch = 'normal';
    };
    const questionTex = posterTex(drawQuestion);
    whenFonts(() => { drawQuestion(questionTex.image.getContext('2d')); questionTex.needsUpdate = true; });

    // The cube poster is a framed photo of the real collection.
    const cubeNetTex = posterTex((c) => {
      c.fillStyle = '#121A1F'; c.fillRect(0, 0, PW, PH);
    });
    new THREE.ImageLoader().load('/photos/me/cube-collection.jpg', (img) => {
      const c = cubeNetTex.image.getContext('2d');
      // The whole print on a gallery mount, heavier at the bottom: no tower cut.
      const M = 40;
      c.fillStyle = '#ece6da'; c.fillRect(0, 0, PW, PH);
      const bw = PW - M * 2;
      const bh = bw * (img.height / img.width);
      c.drawImage(img, M, M, bw, bh);
      cubeNetTex.needsUpdate = true;
      if (still) S.renderStill?.();
    });

    if (!await breathe()) return;

    // The Glory Glory scarf, hung on the back wall: the real one, from a photo.
    {
      const SW = 0.42, SH = 1.86;
      const scarfTex = new THREE.TextureLoader().load('/photos/me/united-scarf.jpg', () => { if (still) S.renderStill?.(); });
      scarfTex.colorSpace = THREE.SRGBColorSpace;
      // The scarf runs from x 305 to 555 and y 0 to 1150 of the 960x1280 photo.
      scarfTex.repeat.set(250 / 960, 1150 / 1280);
      scarfTex.offset.set(305 / 960, 1 - 1150 / 1280);
      const scarf = new THREE.Mesh(
        new THREE.PlaneGeometry(SW, SH, 1, 12),
        new THREE.MeshStandardMaterial({ map: scarfTex, roughness: 0.95, emissive: 0xffffff, emissiveMap: scarfTex, emissiveIntensity: 0.32, side: THREE.DoubleSide }),
      );
      // Pivot at the hook, so it can sway.
      scarf.position.y = -SH / 2;
      const hook = new THREE.Group();
      hook.add(scarf);
      hook.position.set(4.15, 4.55, -4.5);
      scene.add(hook);
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.08, 10), new THREE.MeshStandardMaterial({ color: 0x2a2522, metalness: 0.6, roughness: 0.4 }));
      peg.rotation.x = Math.PI / 2;
      peg.position.set(4.15, 4.57, -4.5);
      scene.add(peg);
      S.scarf = hook;
      addPick('scarf', { center: new THREE.Vector3(4.15, 4.55 - SH / 2, -4.45), size: [SW + 0.04, SH, 0.08], node: null });
    }

    // A wall clock centred over the window (WIN, below: x -4.5, top edge
    // 4.96), so the view of Mumbai and its time hang together. Its second
    // hand sweeps in United red.
    const CLOCK = { x: -4.5, y: 5.47, z: -4.56 };
    {
      const CR = 0.3;
      const clock = new THREE.Group();
      clock.position.set(CLOCK.x, CLOCK.y, CLOCK.z);
      const fc = document.createElement('canvas');
      fc.width = fc.height = 512;
      const faceTex = new THREE.CanvasTexture(fc);
      faceTex.colorSpace = THREE.SRGBColorSpace;
      faceTex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
      const drawFace = () => {
        const g = fc.getContext('2d');
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.fillStyle = '#eeebe3'; g.fillRect(0, 0, 512, 512);
        g.translate(256, 256);
        g.fillStyle = '#1b1b1f';
        for (let i = 0; i < 60; i++) {
          g.save(); g.rotate(i * Math.PI / 30);
          if (i % 5) g.fillRect(-3, -240, 6, 20); else g.fillRect(-8, -240, 16, 54);
          g.restore();
        }
        g.fillStyle = '#6a6a70'; g.font = `600 32px ${fontStack()}`; g.textAlign = 'center';
        g.fillText('Mumbai', 0, 116);
        faceTex.needsUpdate = true;
        if (still) S.renderStill?.();
      };
      drawFace();
      whenFonts(drawFace);
      const face = new THREE.Mesh(new THREE.CircleGeometry(CR, 96),
        new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.7, emissive: 0xffffff, emissiveMap: faceTex, emissiveIntensity: 0.22 }));
      clock.add(face);
      const black = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.35, metalness: 0.6 });
      const rim = new THREE.Mesh(new THREE.TorusGeometry(CR + 0.012, 0.022, 20, 128), black);
      clock.add(rim);
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(CR + 0.02, CR + 0.02, 0.05, 96), black);
      shell.rotation.x = Math.PI / 2; shell.position.z = -0.027;
      clock.add(shell);
      const hand = (w, len, tail, z, mat) => {
        const geo = new THREE.BoxGeometry(w, len + tail, 0.005);
        geo.translate(0, (len - tail) / 2, 0);
        const m = new THREE.Mesh(geo, mat);
        m.position.z = z;
        clock.add(m);
        return m;
      };
      const hourH = hand(0.024, CR * 0.52, 0.04, 0.008, black);
      const minH = hand(0.016, CR * 0.8, 0.05, 0.015, black);
      const red = new THREE.MeshStandardMaterial({ color: 0xd0141c, roughness: 0.4, emissive: 0x6a0408, emissiveIntensity: 0.5 });
      const secH = hand(0.006, CR * 0.86, 0.08, 0.022, red);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.01, 32), red);
      cap.rotation.x = Math.PI / 2; cap.position.z = 0.027;
      clock.add(cap);
      scene.add(clock);
      S.setClock = () => {
        const h = mumbaiHour();
        hourH.rotation.z = -((h % 12) / 12) * Math.PI * 2;
        minH.rotation.z = -(h % 1) * Math.PI * 2;
        secH.rotation.z = -((h * 60) % 1) * Math.PI * 2;
      };
      S.setClock();
      addPick('clock', {
        center: new THREE.Vector3(CLOCK.x, CLOCK.y, CLOCK.z + 0.04), size: [0.7, 0.7, 0.1], node: clock,
        normal: new THREE.Vector3(0, 0, 1), dist: (2 * CR) / (0.36 * 2 * TAN),
      });
    }

    if (!await breathe()) return;

    // ══════════════════════════════════════════════════
    // THE WINDOW (back wall, left): Mumbai, at the time it is there
    // ══════════════════════════════════════════════════
    // A high window in Worli, looking north-west over the sea: towers on the
    // left, the Bandra–Worli Sea Link across the bay and Bandra beyond it. One
    // canvas, redrawn every few seconds on Mumbai time: the sky for the hour,
    // the sun going down over the sea through the afternoon, the moon in its
    // real phase, clouds, which windows are lit, and the Sea Link's lights
    // after dark. Warning lights and a plane on approach are small meshes the
    // tick moves, so the canvas never redraws per frame.
    const WIN = { x: -4.5, y: 3.91, z: -4.586, w: 1.9, h: 2.1, cw: 950, ch: 1050 };
    {
      const W = WIN.cw, H = WIN.ch;
      const wc = document.createElement('canvas');
      paper(wc, W, H);
      const g = wc.getContext('2d');
      const winTex = new THREE.CanvasTexture(wc);
      winTex.colorSpace = THREE.SRGBColorSpace;
      winTex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
      // The same city every visit.
      let seed = 20261212;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const HZ = Math.round(H * 0.6);       // the horizon over the sea
      const DECK = Math.round(H * 0.7);     // the Sea Link's deck, at its near end
      const SHORE = (y) => W * (0.27 + 0.13 * (1 - (y - HZ) / (H - HZ))); // land is left of this
      const LINK0 = W * 0.4;                // where the bridge leaves the shore
      const deckY = (x) => DECK - ((x - LINK0) / (W - LINK0)) * 30; // it runs away toward Bandra
      // Bandra across the bay: low, hazy, a few lights.
      const far = [];
      for (let x = W * 0.36; x < W + 10; x += 4 + rnd() * 10) {
        const w = 14 + rnd() * 34, h = 14 + rnd() * (x > W * 0.7 ? 70 : 40);
        const t = { x, w, h, lit: [] };
        for (let i = 0; i < w * h * 0.01; i++) t.lit.push({ x: x + 2 + rnd() * (w - 4), y: HZ - h + 4 + rnd() * (h - 6), r: rnd(), warm: rnd() < 0.65 });
        far.push(t);
        x += w;
      }
      // Worli, near: tall slab towers on the left, rooftop water tanks, a few
      // masts and lit crowns, and a grid of windows.
      const near = [];
      for (let x = -30; x < W * 0.4; x += 2 + rnd() * 12) {
        const edge = x / (W * 0.4); // shorter toward the sea
        const w = 46 + rnd() * 70, tall = rnd() < 0.3 - edge * 0.2;
        const h = (tall ? H * (0.62 + rnd() * 0.2) : H * (0.34 + rnd() * 0.22)) * (1 - edge * 0.35);
        const t = { x, w, h, tall, tone: rnd(), lit: [] };
        t.step = !tall && rnd() < 0.4 ? 10 + rnd() * 14 : 0;
        t.crown = tall && rnd() < 0.6 ? (rnd() < 0.5 ? '#9fe8ff' : '#ffffff') : null;
        t.tank = !tall && rnd() < 0.7;
        for (let wy = 18 + t.step; wy < t.h - 8; wy += 15) {
          const floor = rnd();
          for (let wx = 6; wx < w - 9; wx += 11) {
            t.lit.push({ x: x + wx, y: H - t.h + wy, r: floor < 0.12 ? 2 : rnd(), warm: rnd() < 0.55, tv: rnd() < 0.03 });
          }
        }
        near.push(t);
        x += w;
      }
      near.sort((a, b) => a.h - b.h); // short ones behind
      const clouds = Array.from({ length: 7 }, () => {
        const w = 150 + rnd() * 250;
        return {
          x0: rnd() * W, y: 50 + rnd() * (HZ * 0.55), w, v: 1.2 + rnd() * 1.6,
          puffs: Array.from({ length: 6 }, (_, i) => ({ dx: (i / 5 - 0.5) * w * 0.8 + (rnd() - 0.5) * 30, dy: (rnd() - 0.5) * 26, r: w * (0.2 + rnd() * 0.15) })),
        };
      });
      const stars = Array.from({ length: 34 }, () => ({ x: rnd() * W, y: rnd() * HZ * 0.6, a: 0.25 + rnd() * 0.5 }));
      const glints = Array.from({ length: 220 }, () => ({ y: HZ + 4 + (rnd() ** 1.6) * (H - HZ - 4), x: rnd(), l: 6 + rnd() * 26 }));
      const KEYS = [ // hour, sky top, horizon, how much day
        [0, '#070b14', '#2b1f2a', 0], [5.4, '#070b14', '#2b1f2a', 0], [6.3, '#2c3562', '#e58a5e', 0.35],
        [7.3, '#7fa6c6', '#dcd6c8', 1], [17.3, '#7fa6c6', '#e3d2b8', 1], [18.3, '#3d3c6c', '#f0824a', 0.35],
        [19.4, '#070b14', '#2b1f2a', 0], [24, '#070b14', '#2b1f2a', 0],
      ];
      const ca = new THREE.Color(), cb = new THREE.Color(), cc = new THREE.Color();
      const at = (h) => {
        let i = 0;
        while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
        const [h0, t0, z0, d0] = KEYS[i], [h1, t1, z1, d1] = KEYS[i + 1];
        const k = Math.min(1, Math.max(0, (h - h0) / (h1 - h0)));
        return {
          top: ca.set(t0).lerp(cc.set(t1), k).getStyle(),
          low: cb.set(z0).lerp(cc.set(z1), k).getStyle(),
          day: d0 + (d1 - d0) * k,
        };
      };
      // Share of windows lit by the hour: evenings full, small hours few.
      const litShare = (h) => (h >= 18 ? 0.42 : h < 1 ? 0.3 : h < 5 ? 0.13 : h < 7.5 ? 0.18 : 0);
      // Moon: age in days from a known new moon, up for about six hours either
      // side of its transit, which runs about 50 minutes later each day.
      const moon = (now, h) => {
        const age = (((now - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % 29.530588) + 29.530588;
        const p = (age % 29.530588) / 29.530588; // 0 new, 0.5 full
        let off = h - (12 + p * 24); off = ((off + 36) % 24) - 12;
        return { p, off, up: Math.abs(off) < 6 };
      };
      const mix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);
      S.winLights = [];
      const draw = () => {
        const now = Date.now(), h = mumbaiHour(now), sky = at(h), share = litShare(h);
        const night = 1 - sky.day;
        // Sky.
        const grad = g.createLinearGradient(0, 0, 0, HZ);
        grad.addColorStop(0, sky.top); grad.addColorStop(0.5, sky.top); grad.addColorStop(1, sky.low);
        g.fillStyle = grad; g.fillRect(0, 0, W, HZ + 2);
        if (night > 0.5) for (const s of stars) { g.fillStyle = `rgba(230, 236, 255, ${s.a * (night - 0.5) * 2})`; g.fillRect(s.x, s.y, 2, 2); }
        // The sun, west over the sea: from early afternoon it sinks toward the
        // horizon on the right, reddening, and sets around half past six.
        const sunK = (h - 13.5) / (18.6 - 13.5);
        const sun = sunK > 0 && sunK < 1 ? { x: W * (0.5 + sunK * 0.3), y: HZ * 0.12 + sunK ** 1.3 * (HZ * 0.88 - 6) } : null;
        if (sun) {
          const low = Math.max(0, (sunK - 0.55) / 0.45);
          const col = mix(0xfff4dc, 0xff7a36, low);
          const r = Math.round(col.r * 255), gg = Math.round(col.g * 255), b = Math.round(col.b * 255);
          const halo = g.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, 220);
          halo.addColorStop(0, `rgba(${r}, ${gg}, ${b}, ${0.55 + 0.25 * low})`);
          halo.addColorStop(1, `rgba(${r}, ${gg}, ${b}, 0)`);
          g.fillStyle = halo; g.fillRect(sun.x - 220, sun.y - 220, 440, 440);
          g.fillStyle = `rgb(${r}, ${gg}, ${b})`;
          g.beginPath(); g.arc(sun.x, sun.y, 22 + low * 6, 0, Math.PI * 2); g.fill();
        }
        const m = moon(now, h);
        if (m.up && sky.day < 0.6 && m.p > 0.04 && m.p < 0.96) {
          // Lit half-disc on the lit side (right while waxing), closed by the
          // terminator: an ellipse that bulges out for a crescent, in for gibbous.
          const mx = W * (0.55 - m.off / 16), my = 110 + Math.abs(m.off) * 46, R = 30;
          const waxing = m.p < 0.5, c = Math.cos(m.p * Math.PI * 2);
          g.save();
          g.fillStyle = 'rgba(238, 234, 218, 0.96)';
          g.shadowColor = 'rgba(238, 234, 218, 0.55)'; g.shadowBlur = 30;
          g.beginPath();
          g.arc(mx, my, R, -Math.PI / 2, Math.PI / 2, !waxing);
          g.ellipse(mx, my, R * Math.abs(c), R, 0, Math.PI / 2, -Math.PI / 2, (c > 0) === waxing);
          g.fill();
          g.restore();
        }
        // Clouds: white by day, the horizon's colour at dawn and dusk, and at
        // night a dull orange from the city below.
        const cloudC = new THREE.Color(0x6a463c).lerp(new THREE.Color(sky.low), 1 - Math.abs(sky.day - 0.35) * 2.2 > 0 ? 0.6 : 0).lerp(new THREE.Color(0xf4f1ec), sky.day);
        const cr = Math.round(cloudC.r * 255), cgc = Math.round(cloudC.g * 255), cbc = Math.round(cloudC.b * 255);
        const ca0 = 0.2 + 0.32 * sky.day;
        for (const cl of clouds) {
          const span = W + cl.w * 2;
          const x = ((((cl.x0 + (now / 1000) * cl.v) % span) + span) % span) - cl.w;
          for (const p of cl.puffs) {
            const cx = x + p.dx, cy = cl.y + p.dy;
            const rg = g.createRadialGradient(cx, cy, 0, cx, cy, p.r);
            rg.addColorStop(0, `rgba(${cr}, ${cgc}, ${cbc}, ${ca0})`);
            rg.addColorStop(1, `rgba(${cr}, ${cgc}, ${cbc}, 0)`);
            g.fillStyle = rg;
            g.fillRect(cx - p.r, cy - p.r, p.r * 2, p.r * 2);
          }
        }
        // The sea: hazy at the horizon, deeper toward the shore.
        const seaTop = new THREE.Color(sky.low).lerp(new THREE.Color(0x0a1018), 0.35 + 0.4 * night);
        const seaLow = mix(0x060a10, 0x3f5c70, sky.day);
        const sea = g.createLinearGradient(0, HZ, 0, H);
        sea.addColorStop(0, seaTop.getStyle()); sea.addColorStop(1, seaLow.getStyle());
        g.fillStyle = sea; g.fillRect(0, HZ, W, H - HZ);
        // Glints on the water, and the sun's path down it.
        for (const s of glints) {
          const x = s.x * W, depth = (s.y - HZ) / (H - HZ);
          const a = (0.1 + 0.22 * sky.day) * (0.4 + depth);
          g.fillStyle = `rgba(255, 255, 255, ${a})`;
          g.fillRect(x, s.y, s.l * (0.4 + depth), 1.5 + depth * 1.5);
        }
        if (sun) {
          const low = Math.max(0, (sunK - 0.4) / 0.6);
          for (let y = HZ + 3; y < H; y += 5) {
            const d = (y - HZ) / (H - HZ), wdt = 10 + d * 90;
            const k = Math.sin(y * 0.7 + now / 900) * 0.5 + 0.5;
            g.fillStyle = `rgba(255, ${Math.round(220 - 90 * low)}, ${Math.round(170 - 110 * low)}, ${(0.18 + 0.4 * low) * k * (1 - d * 0.5)})`;
            g.fillRect(sun.x - wdt / 2 + Math.sin(y * 1.3) * wdt * 0.3, y, wdt * (0.3 + k * 0.5), 2);
          }
        }
        // Bandra across the bay.
        const haze = new THREE.Color(sky.low);
        const farC = mix(0x111722, 0x9aa5ad, sky.day).lerp(haze, 0.35).getStyle();
        const lightOf = (p, k) => (p.tv ? `rgba(150, 180, 255, ${0.75 * k})` : p.warm ? `rgba(255, 204, 138, ${0.9 * k})` : `rgba(222, 234, 255, ${0.82 * k})`);
        for (const t of far) {
          g.fillStyle = farC; g.fillRect(t.x, HZ - t.h, t.w, t.h + 1);
          if (share > 0) for (const p of t.lit) if (p.r < share * 1.5) { g.fillStyle = lightOf(p, 0.6); g.fillRect(p.x, p.y, 2, 2); }
        }
        if (share > 0) { // Bandra's lights, smeared on the water
          for (const t of far) for (const p of t.lit) {
            if (p.r > share * 0.5) continue;
            g.fillStyle = lightOf(p, 0.18);
            for (let y = HZ + 3; y < HZ + 34; y += 4) g.fillRect(p.x - 1 + Math.sin(y + p.x) * 2, y, 3, 2);
          }
        }
        // The Sea Link: deck on its piers, then the two cable-stayed towers,
        // each an inverted Y, with their cables fanned both ways. Concrete by
        // day; after dark the towers are lit gold, the cables white and the
        // deck carries a row of sodium lamps, mirrored in the water.
        const concrete = mix(0x1a1d22, 0xc4c8cb, sky.day).lerp(haze, 0.15);
        const lit = night > 0.5;
        g.lineCap = 'round';
        for (let x = LINK0 + 20; x < W; x += 34) { // piers
          const y = deckY(x);
          g.fillStyle = concrete.getStyle(); g.fillRect(x - 2, y, 4, Math.max(4, (DECK + 18 - y) * 0.6 + 8));
        }
        g.fillStyle = concrete.getStyle();
        g.beginPath();
        g.moveTo(LINK0, DECK); g.lineTo(W, deckY(W)); g.lineTo(W, deckY(W) + 5); g.lineTo(LINK0, DECK + 9);
        g.fill();
        const tower = (tx, ht, span, n) => {
          const base = deckY(tx), top = base - ht, fork = base - ht * 0.38;
          g.strokeStyle = lit ? 'rgba(255, 226, 168, 0.95)' : concrete.getStyle();
          if (lit) { g.shadowColor = 'rgba(255, 200, 120, 0.8)'; g.shadowBlur = 14; }
          g.lineWidth = 7;
          g.beginPath();
          g.moveTo(tx - ht * 0.09, base + 26); g.lineTo(tx, fork); g.lineTo(tx + ht * 0.09, base + 26);
          g.moveTo(tx, fork); g.lineTo(tx, top);
          g.stroke();
          g.shadowBlur = 0;
          // Cables: from the upper mast down to the deck, both ways.
          g.lineWidth = lit ? 1.6 : 1.1;
          g.strokeStyle = lit ? 'rgba(246, 244, 236, 0.75)' : `rgba(${Math.round(concrete.r * 255)}, ${Math.round(concrete.g * 255)}, ${Math.round(concrete.b * 255)}, 0.7)`;
          if (lit) { g.shadowColor = 'rgba(255, 255, 255, 0.6)'; g.shadowBlur = 6; }
          g.beginPath();
          for (let i = 1; i <= n; i++) {
            const ay = top + (fork - top) * 0.55 * (i / n);
            for (const s of [-1, 1]) {
              const dx = s * span * (i / n);
              g.moveTo(tx, ay); g.lineTo(tx + dx, deckY(tx + dx) - 1);
            }
          }
          g.stroke();
          g.shadowBlur = 0;
          return top;
        };
        const tops = [tower(W * 0.6, H * 0.25, W * 0.17, 11), tower(W * 0.87, H * 0.15, W * 0.1, 7)];
        if (lit) {
          for (let x = LINK0 + 8; x < W; x += 13) {
            const y = deckY(x) - 3;
            g.fillStyle = 'rgba(255, 178, 92, 0.95)'; g.fillRect(x, y, 3, 3);
            g.fillStyle = 'rgba(255, 168, 80, 0.16)';
            for (let ry = DECK + 14; ry < DECK + 90; ry += 5) g.fillRect(x + Math.sin(ry * 0.9 + x) * 2, ry + (DECK - y), 3, 2);
          }
        }
        // Worli: the land along the shore, then the towers.
        const landC = mix(0x05070a, 0x434a50, sky.day);
        g.fillStyle = landC.getStyle();
        g.beginPath();
        g.moveTo(0, H); g.lineTo(0, HZ + 30);
        for (let y = HZ + 30; y <= H; y += 15) g.lineTo(SHORE(y), y);
        g.lineTo(SHORE(H), H);
        g.fill();
        if (share > 0) { // the promenade's lamps along the sea face
          for (let y = HZ + 36; y < H; y += 17) {
            g.fillStyle = 'rgba(255, 196, 120, 0.95)'; g.fillRect(SHORE(y) - 3, y, 3, 3);
            g.fillStyle = 'rgba(255, 196, 120, 0.12)'; g.fillRect(SHORE(y) + 2, y + 2, 16, 2);
          }
        }
        const nearA = mix(0x06090d, 0x58616a, sky.day), nearB = mix(0x0f141b, 0x76808a, sky.day);
        const tc = new THREE.Color();
        for (const t of near) {
          const top = H - t.h;
          const body = g.createLinearGradient(0, top, 0, H);
          tc.copy(nearB).lerp(nearA, 0.4 + t.tone * 0.6);
          body.addColorStop(0, tc.getStyle()); body.addColorStop(1, nearA.getStyle());
          g.fillStyle = body;
          g.fillRect(t.x, top + t.step, t.w, t.h);
          if (t.step) g.fillRect(t.x + t.w * 0.18, top, t.w * 0.64, t.step + 1);
          if (t.tank) { g.fillRect(t.x + t.w * 0.2, top - 14 + t.step, 16, 14); g.fillRect(t.x + t.w * 0.55, top - 10 + t.step, 12, 10); }
          if (t.tall) g.fillRect(t.x + t.w * 0.42, top - 34, 3, 34); // mast
          g.fillStyle = `rgba(255, 255, 255, ${0.03 + 0.06 * sky.day})`; // the sky on one edge
          g.fillRect(t.x + t.w - 2, top + t.step, 2, t.h);
          if (t.crown && share > 0) { g.fillStyle = t.crown; g.globalAlpha = 0.75; g.fillRect(t.x + 2, top + 4, t.w - 4, 4); g.globalAlpha = 1; }
          for (const p of t.lit) {
            if (share > 0) {
              if (p.r > share) continue;
              g.fillStyle = lightOf(p, p.r < share * 0.3 ? 0.6 : 1); // some behind curtains
            } else {
              // By day, glass: panes darker than the walls, a few catching the sky.
              g.fillStyle = p.r < 0.12 ? `rgba(200, 216, 230, ${0.5 * sky.day})` : `rgba(28, 38, 50, ${0.45 * sky.day})`;
            }
            g.fillRect(p.x, p.y, 6, 8);
          }
        }
        // A few windows change their mind between draws.
        for (const t of near) for (const p of t.lit) if (p.r <= 1 && rnd() < 0.015) p.r = rnd();
        winTex.needsUpdate = true;
        S.winNight = share > 0 ? 1 : 0;
        S.winTops = tops;
      };
      draw();
      S.drawWindow = draw;

      const glassMat = new THREE.MeshBasicMaterial({ map: winTex, color: 0xd4d4d4, toneMapped: false });
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(WIN.w, WIN.h), glassMat);
      glass.position.set(WIN.x, WIN.y, WIN.z);
      scene.add(glass);
      // Aluminium frame with rounded edges, the sliding sashes' centre rail
      // and a fixed top light.
      const alu = new THREE.MeshStandardMaterial({ color: 0x6a7076, roughness: 0.38, metalness: 0.55 });
      S.envMats.push(alu);
      const bar = (w, h, x, y, d = 0.07) => {
        const b = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.012), alu);
        b.position.set(WIN.x + x, WIN.y + y, WIN.z + d / 2 - 0.004);
        scene.add(b);
      };
      const F = 0.07;
      bar(WIN.w + 2 * F, F, 0, WIN.h / 2 + F / 2);
      bar(WIN.w + 2 * F, F, 0, -WIN.h / 2 - F / 2);
      bar(F, WIN.h, -WIN.w / 2 - F / 2, 0);
      bar(F, WIN.h, WIN.w / 2 + F / 2, 0);
      bar(0.036, WIN.h * 0.72, 0, -WIN.h * 0.14, 0.05);
      bar(WIN.w, 0.036, 0, WIN.h * 0.22, 0.05);
      // A stone sill.
      const sill = new THREE.Mesh(new RoundedBoxGeometry(WIN.w + 0.3, 0.05, 0.2, 2, 0.015), new THREE.MeshStandardMaterial({ color: 0x6f6a63, roughness: 0.55, metalness: 0.05 }));
      sill.position.set(WIN.x, WIN.y - WIN.h / 2 - F - 0.025, WIN.z + 0.1);
      scene.add(sill);
      // A faint diagonal sheen, so it reads as glass.
      const sc = document.createElement('canvas');
      sc.width = 64; sc.height = 64;
      const sg = sc.getContext('2d');
      const sh = sg.createLinearGradient(0, 0, 64, 64);
      sh.addColorStop(0.3, 'rgba(255,255,255,0)'); sh.addColorStop(0.45, 'rgba(255,255,255,1)'); sh.addColorStop(0.6, 'rgba(255,255,255,0)');
      sg.fillStyle = sh; sg.fillRect(0, 0, 64, 64);
      const sheen = new THREE.Mesh(new THREE.PlaneGeometry(WIN.w, WIN.h), new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(sc), transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      }));
      sheen.position.set(WIN.x, WIN.y, WIN.z + 0.004);
      scene.add(sheen);
      const toWin = (px, py, dz = 0.002) => new THREE.Vector3(WIN.x - WIN.w / 2 + (px / W) * WIN.w, WIN.y + WIN.h / 2 - (py / H) * WIN.h, WIN.z + dz);
      // Red warning lights on the tall towers' masts and the Sea Link's two towers.
      const redMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
      const reds = near.filter((t) => t.tall).map((t) => [t.x + t.w * 0.42 + 1.5, H - t.h - 34]);
      reds.push([W * 0.6, S.winTops[0] - 2], [W * 0.87, S.winTops[1] - 2]);
      for (const [px, py] of reds) {
        if (px < 10 || px > W - 10 || py < 10) continue;
        const d = new THREE.Mesh(new THREE.PlaneGeometry(0.018, 0.018), redMat);
        d.position.copy(toWin(px, py));
        scene.add(d);
      }
      S.winRed = redMat;
      // A plane on approach to the airport, north of Bandra: a small white
      // silhouette by day with its contrail, its strobe and the red and green
      // wingtip lights by night.
      const pc = document.createElement('canvas');
      pc.width = 128; pc.height = 64;
      {
        const p = pc.getContext('2d');
        p.fillStyle = '#fff';
        p.beginPath(); // fuselage, nose to the left (it flies right to left)
        p.ellipse(64, 32, 54, 6, 0, 0, Math.PI * 2); p.fill();
        p.beginPath(); p.moveTo(58, 30); p.lineTo(82, 4); p.lineTo(92, 4); p.lineTo(76, 30); p.fill();   // far wing
        p.beginPath(); p.moveTo(58, 34); p.lineTo(82, 60); p.lineTo(92, 60); p.lineTo(76, 34); p.fill(); // near wing
        p.beginPath(); p.moveTo(104, 30); p.lineTo(120, 12); p.lineTo(126, 12); p.lineTo(118, 32); p.fill(); // fin
      }
      const planeTex = new THREE.CanvasTexture(pc);
      const planeMat = new THREE.MeshBasicMaterial({ map: planeTex, color: 0xe8ecf0, transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
      const plane = new THREE.Group();
      const body = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.04), planeMat);
      plane.add(body);
      const lamp = (color, x, y) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.012), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
        m.position.set(x, y, 0.001); plane.add(m);
        return m.material;
      };
      const strobe = lamp(0xffffff, 0, 0), portL = lamp(0xff3030, 0.008, 0.017), stbdL = lamp(0x30ff6a, 0.008, -0.017);
      const tc2 = document.createElement('canvas');
      tc2.width = 128; tc2.height = 4;
      {
        const t = tc2.getContext('2d');
        const tg = t.createLinearGradient(0, 0, 128, 0);
        tg.addColorStop(0, 'rgba(255,255,255,0.9)'); tg.addColorStop(1, 'rgba(255,255,255,0)');
        t.fillStyle = tg; t.fillRect(0, 0, 128, 4);
      }
      const trailMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(tc2), transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
      const trail = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.006), trailMat);
      trail.geometry.translate(0.5, 0, 0); // grows from the tail
      trail.position.x = 0.035;
      plane.add(trail);
      plane.position.z = WIN.z + 0.004;
      plane.visible = false;
      scene.add(plane);
      S.winPlane = { group: plane, bodyMat: planeMat, strobe, portL, stbdL, trail, trailMat, next: 6 + Math.random() * 10, t0: -1 };
      addPick('window', {
        center: new THREE.Vector3(WIN.x, WIN.y, WIN.z + 0.06), size: [WIN.w + 0.1, WIN.h + 0.1, 0.12],
        normal: new THREE.Vector3(0, 0, 1), dist: WIN.h / (0.62 * 2 * TAN),
      });
    }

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
      const mat = new THREE.MeshBasicMaterial({ map, color: base.clone(), toneMapped: false, transparent: true });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(POSTER_W, POSTER_H), mat);
      mesh.userData.wallId = id;
      grp.add(mesh);
      scene.add(grp);
      WALL[id] = {
        hit: mesh, center: grp.position.clone(), w: POSTER_W, h: POSTER_H, hl: 0, dim: 0,
        apply: (hl) => { grp.scale.setScalar(1 + 0.04 * hl); mat.color.lerpColors(base, lit, hl); },
        // Faded out while another wall object has its panel open, so nothing
        // peeks out from under the panel.
        setDim: (k) => { mat.opacity = 1 - k; grp.visible = k < 0.98; },
      };
    });
    muMesh.userData.wallId = 'united';
    WALL.united = {
      hit: muMesh, center: muMesh.position.clone(), w: MU_W, h: MU_H, hl: 0,
      apply: (hl) => {
        const k = 1 + 0.04 * hl;
        muMesh.scale.setScalar(k); muTubeMesh.scale.setScalar(k); muGlowPlate.scale.setScalar(k);
        muTubeMat.opacity = 0.38 + 0.22 * hl;
      },
    };

    if (!await breathe()) return;

    // ══════════════════════════════════════════════════
    // THE SIDE WALLS: a club on each, and the Data-verse and Stan Lee
    // ══════════════════════════════════════════════════
    // Two posters face each other across the room at the devil's height:
    // Ramos with the Undécima on the left wall, Ronaldo lining up a free kick
    // at Old Trafford on the right (both CC BY 2.0, from Wikimedia Commons;
    // the credit is in each tag). In the far left corner, the Into the
    // Data-verse wall the DataHack team painted, with a Stan Lee print under
    // it. Each is a desk-style pick: a click flies in square to it and pins
    // its tag.
    {
      const SIDE_X = 5.6 - 0.02;
      const sheet = (w, h) => {
        const c = document.createElement('canvas');
        paper(c, w, h);
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
        return { c, g: c.getContext('2d'), t };
      };
      // A framed print on a side wall, facing into the room. `tone` dims the
      // self-lit print so a white sheet does not out-glow the room.
      const sidePrint = (id, side, z, y, w, h, map, tone = 0xd0d0d0) => {
        const s = side === 'left' ? -1 : 1;
        const grp = new THREE.Group();
        grp.position.set(s * SIDE_X, y, z);
        grp.rotation.y = -s * Math.PI / 2;
        const fr = new THREE.Mesh(new RoundedBoxGeometry(w + 0.07, h + 0.07, 0.035, 2, 0.01), frameMat);
        fr.position.z = -0.012;
        grp.add(fr);
        const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color: tone, toneMapped: false }));
        pic.position.z = 0.0066;
        grp.add(pic);
        scene.add(grp);
        addPick(id, {
          center: new THREE.Vector3(s * (SIDE_X - 0.03), y, z), size: [0.1, h + 0.07, w + 0.07], node: grp,
          normal: new THREE.Vector3(-s, 0, 0), dist: h / (0.68 * 2 * TAN),
        });
      };
      const fit = (g, text, weight, px, maxW, stretch = 'normal') => {
        if ('fontStretch' in g) g.fontStretch = stretch;
        do g.font = `${weight} ${px}px ${fontStack()}`; while (g.measureText(text).width > maxW && (px -= 2) > 20);
      };

      if (!await breathe()) return;

      // The two footballers: the photo inset on the club's colour, the name
      // set wide under it and the shirt number in the corner.
      const PW2 = 800, PH2 = 1240;
      const player = (src, { name, sub, num, paper, ink, soft, accent }) => {
        const { g, t } = sheet(PW2, PH2);
        let img = null;
        const draw = () => {
          g.fillStyle = paper; g.fillRect(0, 0, PW2, PH2);
          // The photo is cropped to fill its window (cover), so the band
          // under it keeps room for the name and the line under that.
          const X = 64, Y = 64, IW = PW2 - 2 * X, IH = PH2 - Y - 220;
          g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(X, Y, IW, IH);
          if (img) {
            const k = Math.max(IW / img.width, IH / img.height);
            const sw = IW / k, sh = IH / k;
            g.drawImage(img, (img.width - sw) / 2, (img.height - sh) * 0.3, sw, sh, X, Y, IW, IH);
          }
          g.fillStyle = accent; g.fillRect(X, Y + IH + 30, 96, 9);
          g.fillStyle = ink;
          fit(g, name, 800, 108, IW - 150, 'expanded');
          g.fillText(name, X - 4, Y + IH + 132);
          g.font = `500 32px ${fontStack()}`;
          if ('fontStretch' in g) g.fontStretch = 'normal';
          g.fillStyle = soft;
          g.fillText(sub, X, Y + IH + 182);
          g.font = `800 150px ${fontStack()}`;
          g.textAlign = 'right'; g.fillStyle = accent;
          g.fillText(num, PW2 - X + 6, Y + IH + 176);
          g.textAlign = 'left';
          t.needsUpdate = true;
          if (still) S.renderStill?.();
        };
        draw();
        new THREE.ImageLoader().load(src, (im) => { img = im; draw(); });
        whenFonts(draw);
        return t;
      };
      // Ronaldo's bottom edge sits at 3.71, which clears the cabinet's top
      // (3.54) from the overview and from the poster's own close-up. Ramos
      // has no cabinet under him and hangs lower, clear of the nav.
      const PH_W = 1.04, PH_H = PH_W * (PH2 / PW2), PH_Z = -1.95, PH_Y = 3.71 + PH_H / 2;
      sidePrint('ramos', 'left', PH_Z, PH_Y - 0.24, PH_W, PH_H, player('/photos/wall/ramos.webp', {
        name: 'RAMOS', sub: 'Real Madrid, the Undécima, 2016', num: '4',
        paper: '#f3f1ea', ink: '#1a1d33', soft: 'rgba(26,29,51,0.7)', accent: '#c9a245',
      }), 0xb4b4b4);
      sidePrint('ronaldo', 'right', PH_Z, PH_Y, PH_W, PH_H, player('/photos/wall/ronaldo.webp', {
        name: 'RONALDO', sub: 'Manchester United, 2008', num: '7',
        paper: '#c8102e', ink: '#ffffff', soft: 'rgba(255,255,255,0.78)', accent: '#fbe122',
      }));

      if (!await breathe()) return;

      // Into the Data-verse: the team's painted wall, as a print on a mount.
      {
        const { g, t } = sheet(960, 700);
        g.fillStyle = '#ece6da'; g.fillRect(0, 0, 960, 700);
        new THREE.ImageLoader().load('/photos/people/dataverse-wall.webp', (im) => {
          const M = 34, w = 960 - 2 * M, h = w * (im.height / im.width);
          g.drawImage(im, M, M, w, h);
          t.needsUpdate = true;
          if (still) S.renderStill?.();
        });
        sidePrint('dataverse', 'left', -3.72, 4.88, 1.4, 1.4 * (700 / 960), t);
      }

      // Stan Lee: the line from Amazing Fantasy #15 in a comic caption box,
      // on newsprint with a web in one corner and halftone along the foot,
      // signed off with his "Excelsior!" in a starburst. Everything is centred
      // on the sheet, and each line of the caption is measured: all four share
      // the size at which the widest one fits inside the box.
      {
        const SW = 800, SH = 1000, INK = '#141418';
        const { g, t } = sheet(SW, SH);
        const draw = () => {
          g.fillStyle = '#efe6cf'; g.fillRect(0, 0, SW, SH);
          // Halftone rising from the foot of the sheet.
          for (let y = SH * 0.66; y < SH + 22; y += 22) for (let x = 0; x < SW + 22; x += 22) {
            const r = 9 * Math.min(1, (y - SH * 0.66) / (SH * 0.3));
            if (r < 0.6) continue;
            g.fillStyle = 'rgba(210, 43, 43, 0.85)';
            g.beginPath(); g.arc(x + ((Math.round(y / 22)) % 2) * 11, y, r, 0, Math.PI * 2); g.fill();
          }
          // A web from the top right corner.
          g.strokeStyle = 'rgba(20, 20, 24, 0.85)'; g.lineWidth = 3;
          const cx = SW + 10, cy = -10, R = 300;
          const spokes = Array.from({ length: 8 }, (_, i) => Math.PI / 2 + (i / 7) * (Math.PI / 2));
          g.beginPath();
          for (const a of spokes) { g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); }
          for (let k = 1; k <= 5; k++) {
            const r = (k / 5) * R * 0.95;
            for (let i = 0; i < spokes.length - 1; i++) {
              const a0 = spokes[i], a1 = spokes[i + 1], am = (a0 + a1) / 2;
              g.moveTo(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r);
              g.quadraticCurveTo(cx + Math.cos(am) * r * 0.86, cy + Math.sin(am) * r * 0.86, cx + Math.cos(a1) * r, cy + Math.sin(a1) * r);
            }
          }
          g.stroke();
          // The caption box, centred and tilted a little.
          const LINES = ['WITH GREAT POWER', 'THERE MUST ALSO', 'COME GREAT', 'RESPONSIBILITY.'];
          const BW = 640, BH = 400, PAD = 44;
          g.save();
          g.translate(SW / 2, 370); g.rotate(-0.035);
          g.fillStyle = '#ffe45c'; g.fillRect(-BW / 2, -BH / 2, BW, BH);
          g.lineWidth = 8; g.strokeStyle = INK; g.strokeRect(-BW / 2, -BH / 2, BW, BH);
          g.font = `800 100px ${fontStack()}`;
          const widest = Math.max(...LINES.map((l) => g.measureText(l).width));
          const px = Math.min(76, Math.floor((100 * (BW - 2 * PAD)) / widest));
          g.font = `800 ${px}px ${fontStack()}`;
          g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
          LINES.forEach((l, i) => g.fillText(l, 0, (i - (LINES.length - 1) / 2) * px * 1.24));
          g.restore();
          // The credit, centred under the box on clear paper.
          g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = INK;
          g.font = `700 44px ${fontStack()}`;
          g.fillText('Stan Lee', SW / 2, 640);
          g.font = `500 28px ${fontStack()}`;
          g.fillText('Amazing Fantasy #15, 1962', SW / 2, 684);
          // Excelsior!, in a starburst at the foot, inside the sheet.
          g.save();
          g.translate(SW / 2, 858); g.rotate(-0.08);
          g.beginPath();
          for (let i = 0; i <= 28; i++) {
            const a = (i / 28) * Math.PI * 2, r = i % 2 ? 92 : 136;
            g.lineTo(Math.cos(a) * r * 1.3, Math.sin(a) * r * 0.74);
          }
          g.closePath();
          g.fillStyle = '#d22b2b'; g.fill();
          g.lineWidth = 6; g.strokeStyle = INK; g.stroke();
          g.fillStyle = '#ffffff'; g.textBaseline = 'middle';
          g.font = `800 100px ${fontStack()}`;
          const ex = Math.min(48, Math.floor((100 * 200) / g.measureText('EXCELSIOR!').width));
          g.font = `800 ${ex}px ${fontStack()}`;
          g.fillText('EXCELSIOR!', 0, 3);
          g.restore();
          g.textAlign = 'left'; g.textBaseline = 'alphabetic';
          t.needsUpdate = true;
          if (still) S.renderStill?.();
        };
        draw();
        whenFonts(draw);
        sidePrint('stanlee', 'left', -3.72, 3.6, 0.92, 1.15, t, 0xc4c4c4);
      }

    }

    if (!await breathe()) return;

    // ══════════════════════════════════════════════════
    // THINGS THAT ARE ACTUALLY JAY'S
    // ══════════════════════════════════════════════════

    // Camera, for the photography: Jay's Sony a6400 with the 18–135 zoom, built
    // in millimetres to Sony's published size (120 × 66.9 × 59.7 mm). Built, not
    // scanned: black cameras scan badly. Lens faces the room (+z); the grip is
    // at -x, the viewfinder at the back of +x, as on the real one.
    {
      const cam = new THREE.Group();
      const a64 = new THREE.Group();
      a64.scale.setScalar(0.0035);
      a64.position.z = -0.157; // centre the body-and-lens on the group
      cam.add(a64);
      const body  = new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.62, metalness: 0.1 });
      const satin = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.4, metalness: 0.3 });
      const metal = new THREE.MeshStandardMaterial({ color: 0x9a9da4, roughness: 0.3, metalness: 0.9 });
      const glass = new THREE.MeshStandardMaterial({ color: 0x0a1226, roughness: 0.08, metalness: 0.95 });
      const add = (geo, mat, x, y, z, rx = 0) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; a64.add(m);
        return m;
      };
      const tex = (w, h, draw) => {
        const c = document.createElement('canvas');
        paper(c, w, h);
        draw(c.getContext('2d'));
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        return t;
      };
      // Knurling for the dials and the zoom ring: dark ribs, `n` tiles around.
      const ribbed = (n) => {
        const t = tex(64, 4, (g) => {
          g.fillStyle = '#26282d'; g.fillRect(0, 0, 64, 4);
          g.fillStyle = '#0a0a0c'; for (let i = 0; i < 64; i += 4) g.fillRect(i, 0, 2, 4);
        });
        t.wrapS = THREE.RepeatWrapping; t.repeat.set(n, 1);
        return new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, metalness: 0.2 });
      };
      const UP = Math.PI / 2; // turns a cylinder's axis from y to z

      // Body, and the grip that stands forward of it.
      add(new RoundedBoxGeometry(120, 66.9, 34, 4, 4), body, 0, 33.45, 0);
      add(new RoundedBoxGeometry(26, 64, 40, 4, 6), body, -47, 32, 16);
      // Back: tilting screen and the viewfinder's eyecup.
      add(new RoundedBoxGeometry(70, 46, 4, 2, 1.5), satin, 22, 25, -19);
      const screen = add(new THREE.PlaneGeometry(64, 40), glass, 22, 25, -21.05);
      screen.rotation.y = Math.PI;
      add(new RoundedBoxGeometry(26, 18, 7, 2, 3), satin, 43, 58, -20.5);
      add(new THREE.CylinderGeometry(10, 10, 2, 32), satin, -36, 28, -17.8, UP);

      // Lens: the E 18-135mm F3.5-5.6 OSS at 18 mm (67.2 mm across, 88 long,
      // 55 mm filter): mount ring, a wide rubber zoom ring, the focal-length
      // band, the narrower focus ring, and the name ring round the front glass.
      const LX = 8, LY = 33.6, LZ = 17;
      const lensSatin = new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.42, metalness: 0.3, side: THREE.DoubleSide });
      add(new THREE.CylinderGeometry(30.5, 30.5, 2, 48), metal, LX, LY, LZ + 1, UP);
      const barrel = new THREE.LatheGeometry([
        [29.8, 0], [31.8, 0.8], [33.2, 3], [33.6, 6], [33.6, 82], [33.2, 85.5], [32, 87.4], [30.4, 88], [29.5, 87.2],
      ].map(([r, h]) => new THREE.Vector2(r, h)), 72);
      add(barrel, lensSatin, LX, LY, LZ + 2, UP);
      // The zoom ring: wide, deep ribs.
      add(new THREE.CylinderGeometry(33.9, 33.9, 34, 96, 1, true), ribbed(18), LX, LY, LZ + 2 + 26, UP);
      // The focal-length scale between the rings, read from the top.
      const scale = tex(1024, 64, (g) => {
        g.fillStyle = '#1c1e22'; g.fillRect(0, 0, 1024, 64);
        g.fillStyle = '#e4e6ea'; g.font = '600 30px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        ['18', '24', '35', '50', '70', '100', '135'].forEach((f, i) => g.fillText(f, 120 + i * 46, 34));
        g.fillStyle = '#8e9299'; g.fillRect(96, 4, 2, 10);
      });
      scale.wrapS = THREE.RepeatWrapping;
      const band = add(new THREE.CylinderGeometry(33.7, 33.7, 7, 96, 1, true), new THREE.MeshStandardMaterial({ map: scale, roughness: 0.45 }), LX, LY, LZ + 2 + 47.5, UP);
      band.rotation.y = -0.6;
      // The focus ring: finer ribs, nearer the front.
      add(new THREE.CylinderGeometry(33.5, 33.5, 15, 96, 1, true), ribbed(30), LX, LY, LZ + 2 + 63, UP);
      // Front: the name ring round a recessed front element.
      const F = LZ + 2 + 87.8;
      const ring = tex(512, 512, (g) => {
        g.fillStyle = '#0c0d10'; g.fillRect(0, 0, 512, 512);
        g.fillStyle = '#d9dbe0'; g.font = '600 26px Arial, sans-serif'; g.textAlign = 'center';
        g.translate(256, 256);
        g.rotate(-1.4);
        for (const ch of 'E 3.5-5.6/18-135 OSS   SONY   Ø55') { g.fillText(ch, 0, -222); g.rotate(0.06); }
      });
      add(new THREE.RingGeometry(23.5, 30.2, 64), new THREE.MeshStandardMaterial({ map: ring, roughness: 0.5 }), LX, LY, F);
      add(new THREE.CircleGeometry(23.5, 48), new THREE.MeshBasicMaterial({ color: 0x030304 }), LX, LY, F - 7);
      add(new THREE.SphereGeometry(46, 48, 12, 0, Math.PI * 2, 0, 0.53), glass, LX, LY, F - 46.5, UP);

      // Top: shutter button in its on/off collar on the grip, C1, the mode and
      // control dials, the hot shoe, and the pop-up flash over the viewfinder.
      add(new THREE.CylinderGeometry(8.5, 8.5, 2, 32), satin, -46, 64.6, 20);
      add(new THREE.CylinderGeometry(5.5, 5.8, 2.6, 32), metal, -46, 66.4, 20);
      add(new THREE.CylinderGeometry(3, 3, 1.4, 20), satin, -38, 67.4, 2);
      const modes = tex(256, 256, (g) => {
        g.fillStyle = '#1e2024'; g.fillRect(0, 0, 256, 256);
        g.fillStyle = '#e6e8ec'; g.font = '700 26px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.translate(128, 128);
        for (const m of ['AUTO', 'P', 'A', 'S', 'M', 'MR', '▶', 'S&Q', 'SCN']) {
          g.fillText(m, 0, -96); g.rotate((Math.PI * 2) / 9);
        }
      });
      const capMat = new THREE.MeshStandardMaterial({ map: modes, roughness: 0.45, metalness: 0.2 });
      add(new THREE.CylinderGeometry(11.5, 11.5, 7, 48), [ribbed(3), capMat, satin], -22, 70.4, -4);
      add(new THREE.CylinderGeometry(9.5, 9.5, 4.5, 48), [ribbed(3), satin, satin], -3, 69.2, -7);
      add(new THREE.BoxGeometry(20, 1.2, 18), metal, 14, 67.5, -3);
      add(new THREE.BoxGeometry(14, 1.6, 15), body, 14, 67.8, -3);
      add(new RoundedBoxGeometry(32, 2, 26, 2, 0.8), body, 42, 67.2, -3);
      // Strap lugs.
      for (const x of [-60.5, 60.5]) add(new THREE.BoxGeometry(2, 6, 7), metal, x, 58, 0);

      // Front: the AF lamp and the wordmark beside the grip.
      add(new THREE.CircleGeometry(2.8, 20), new THREE.MeshStandardMaterial({ color: 0x3a1410, roughness: 0.2, metalness: 0.4 }), -28, 52, 17.05);
      const sony = tex(256, 64, (g) => {
        g.fillStyle = '#e8eaee'; g.font = '700 54px Georgia, "Times New Roman", serif';
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SONY', 128, 34);
      });
      add(new THREE.PlaneGeometry(16, 4), new THREE.MeshStandardMaterial({ map: sony, transparent: true, roughness: 0.5 }), -21, 61.2, 17.05);

      // Front row, between the mouse and the coffee, turned towards you.
      cam.position.set(2.06, deskSurf, 1.02);
      cam.rotation.y = -0.35;
      scene.add(cam);
      S.camGroup = cam;
      addPick('camera', { center: new THREE.Vector3(2.06, deskSurf + 0.13, 1.04), size: [0.56, 0.32, 0.5], node: cam });
    }

    if (!await breathe()) return;

    // The DJI Mini 4K, new in December 2026, for photographs from the air.
    // Built in millimetres like the camera, nose (and gimbal) along local +z:
    // grey shell over a darker belly, front arms high on little legs, rear arms
    // sloping down to the desk, props folded back. Parked behind the mouse,
    // right of the centre stand. A click flies it (DRONE_FLY, in the tick).
    {
      const dr = new THREE.Group();   // picked and hover-scaled
      const fly = new THREE.Group();  // moved by the flight
      dr.add(fly);
      const mm = new THREE.Group();
      mm.scale.setScalar(0.0029);
      fly.add(mm);
      const shell = new THREE.MeshStandardMaterial({ color: 0x868b91, roughness: 0.5, metalness: 0.1 });
      const belly = new THREE.MeshStandardMaterial({ color: 0x4d5156, roughness: 0.6, metalness: 0.05 });
      const dark  = new THREE.MeshStandardMaterial({ color: 0x18191c, roughness: 0.45, metalness: 0.3 });
      const glass = new THREE.MeshStandardMaterial({ color: 0x0a1226, roughness: 0.08, metalness: 0.95 });
      S.envMats.push(shell, glass);
      const add = (geo, mat, x, y, z, parent = mm) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z); m.castShadow = true; parent.add(m);
        return m;
      };
      add(new RoundedBoxGeometry(66, 30, 138, 4, 12), shell, 0, 43, 0);
      add(new RoundedBoxGeometry(56, 14, 118, 3, 6), belly, 0, 25, -2);
      // Gimbal: the yoke under the nose, the camera hanging from it.
      add(new THREE.BoxGeometry(26, 8, 12), dark, 0, 28, 64);
      add(new RoundedBoxGeometry(26, 20, 20, 3, 5), dark, 0, 18, 76);
      add(new THREE.CircleGeometry(7, 24), glass, 0, 18, 86.2);
      const discMat = new THREE.MeshBasicMaterial({ color: 0xc4cad0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
      const props = [];
      // [hinge on the body, motor, spin direction]
      for (const [from, to, dir] of [
        [[ 30, 46,  40], [ 98, 46,  70],  1],
        [[-30, 46,  40], [-98, 46,  70], -1],
        [[ 28, 26, -44], [ 96, 10, -78], -1],
        [[-28, 26, -44], [-96, 10, -78],  1],
      ]) {
        const [fx, fy, fz] = from, [tx, ty, tz] = to;
        const dx = tx - fx, dy = ty - fy, dz = tz - fz;
        const arm = add(new RoundedBoxGeometry(13, 10, Math.hypot(dx, dy, dz), 2, 4), shell, (fx + tx) / 2, (fy + ty) / 2, (fz + tz) / 2);
        arm.rotation.order = 'YXZ';
        arm.rotation.y = Math.atan2(dx, dz);
        arm.rotation.x = -Math.atan2(dy, Math.hypot(dx, dz));
        add(new THREE.CylinderGeometry(11, 12, 16, 24), belly, tx, ty, tz);
        add(new THREE.CylinderGeometry(4, 4, 6, 12), dark, tx, ty + 11, tz);
        if (ty > 20) add(new THREE.CylinderGeometry(3.5, 4.5, ty - 8, 10), belly, tx, (ty - 8) / 2, tz); // front legs
        const prop = new THREE.Group();
        prop.position.set(tx, ty + 13, tz);
        prop.rotation.y = Math.PI / 2; // folded back along the body
        for (const k of [1, -1]) add(new THREE.BoxGeometry(60, 1.6, 9), dark, k * 33, 0, 0, prop).rotation.x = k * 0.14;
        mm.add(prop);
        const disc = new THREE.Mesh(new THREE.CircleGeometry(64, 40), discMat);
        disc.rotation.x = -Math.PI / 2;
        disc.position.set(tx, ty + 13, tz);
        mm.add(disc);
        props.push({ prop, dir });
      }
      // Status light at the tail: dark on the desk, green in the air.
      const ledMat = new THREE.MeshBasicMaterial({ color: 0x18301a });
      add(new THREE.SphereGeometry(3.4, 10, 8), ledMat, 0, 44, -69.5);
      dr.position.set(1.28, deskSurf, 0.26);
      dr.rotation.y = -0.55;
      scene.add(dr);
      S.drone = { fly, props, discMat, ledMat };
      addPick('drone', { center: new THREE.Vector3(1.28, deskSurf + 0.16, 0.26), size: [0.62, 0.36, 0.56], node: dr });
      // Focus looks at the middle of the flight, a little closer than its size.
      PICK.drone.center.y = deskSurf + 0.34;
      PICK.drone.radius = 0.5;
    }

    // A gavel on its block, on the lower board of the cabinet: a year of
    // chairing rooms as Vice President of DJS MUNSOC.
    {
      const gavel = new THREE.Group();
      const wood = new THREE.MeshStandardMaterial({ color: 0x5b3420, roughness: 0.5, metalness: 0.05 });
      const brass = new THREE.MeshStandardMaterial({ color: 0xc9a05a, roughness: 0.3, metalness: 0.85 });
      const block = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.162, 0.05, 48), wood);
      block.position.y = 0.025; block.castShadow = true; gavel.add(block);
      const blockBand = new THREE.Mesh(new THREE.CylinderGeometry(0.163, 0.163, 0.012, 48), brass);
      blockBand.position.y = 0.012; gavel.add(blockBand);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.3, 32), wood);
      head.rotation.z = Math.PI / 2; head.position.y = 0.108; head.castShadow = true; gavel.add(head);
      for (const x of [-0.115, 0.115]) {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.016, 32), brass);
        b.rotation.z = Math.PI / 2; b.position.set(x, 0.108, 0); gavel.add(b);
      }
      // The handle runs from the head to the desk, along local +z.
      const len = 0.5, drop = 0.108 - 0.022;
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.024, len, 20), wood);
      handle.rotation.x = Math.PI / 2 - Math.atan2(drop, len);
      handle.position.set(0, 0.108 - drop / 2, 0.05 + len / 2);
      handle.castShadow = true; gavel.add(handle);
      gavel.position.set(SHELF_X + 0.12, SHELF_LOW, SHELF_Z);
      gavel.rotation.y = Math.PI / 2 - 0.25;
      gavel.scale.setScalar(0.85);
      scene.add(gavel);
      S.envMats.push(wood, brass);
      addPick('gavel', { center: new THREE.Vector3(SHELF_X + 0.3, SHELF_LOW + 0.08, SHELF_Z), size: [0.66, 0.22, 0.34], node: gavel });
    }

    // The cup on the top board of the cabinet: the Trophies tab, on the wall.
    {
      const trophy = new THREE.Group();
      const gold = new THREE.MeshStandardMaterial({ color: 0xd8aa45, roughness: 0.25, metalness: 0.95, side: THREE.DoubleSide });
      const plinth = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.09, 0.24, 2, 0.012), new THREE.MeshStandardMaterial({ color: 0x17171a, roughness: 0.35, metalness: 0.2 }));
      plinth.position.y = 0.045; plinth.castShadow = true; trophy.add(plinth);
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.04), gold);
      plate.position.set(0, 0.045, 0.1205); trophy.add(plate);
      const cup = new THREE.Mesh(new THREE.LatheGeometry([
        [0, 0.09], [0.075, 0.09], [0.075, 0.112], [0.03, 0.132], [0.021, 0.24], [0.042, 0.268], [0.03, 0.286],
        [0.09, 0.31], [0.125, 0.38], [0.138, 0.47], [0.143, 0.53], [0.133, 0.53], [0.128, 0.47], [0.115, 0.39], [0, 0.36],
      ].map(([r, h]) => new THREE.Vector2(r, h)), 56), gold);
      cup.castShadow = true; trophy.add(cup);
      for (const sx of [-1, 1]) {
        const h = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.011, 10, 28, Math.PI), gold);
        h.position.set(sx * 0.13, 0.44, 0); h.rotation.z = -sx * Math.PI / 2; trophy.add(h);
      }
      trophy.position.set(SHELF_X + 0.14, SHELF_HIGH, SHELF_Z);
      trophy.rotation.y = -0.45;
      trophy.scale.setScalar(0.78);
      scene.add(trophy);
      S.envMats.push(gold);
      addPick('trophy', { center: new THREE.Vector3(SHELF_X + 0.14, SHELF_HIGH + 0.21, SHELF_Z), size: [0.36, 0.46, 0.32], node: trophy });
    }

    if (!await breathe()) return;

    // A dev board (the buoy runs on an ESP32-S3), scaled up so it reads from the overview. Board-local:
    // x along the long edge, GPIO header at the back (-z), USB + Ethernet on
    // the +x short edge, USB-C and two micro-HDMI facing the room (+z).
    let boardLedMat;
    {
      const BL = 0.46, BD = 0.30, TOP = 0.022;
      const board = new THREE.Group();
      const add = (geo, mat, x, y, z) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(x, y, z); board.add(m);
        return m;
      };

      const pcv = document.createElement('canvas');
      paper(pcv, 768, 500);
      {
        const c = pcv.getContext('2d'), W = 768, H = 500;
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
        c.fillText('ESP32-S3', X(-0.205), Y(0.098));
        c.font = '600 18px Inter, Arial, sans-serif';
        c.fillText('WROOM-1', X(-0.095), Y(-0.058));
        c.fillText('LoRa', X(0.075), Y(-0.022));
        c.fillText('PSRAM', X(-0.195), Y(-0.058));
        c.fillText('J8', X(-0.17), Y(-0.088));
        c.fillText('PWR', X(-0.222), Y(0.03));
        c.fillText('USB   UART', X(-0.122), Y(0.112));
        c.strokeRect(X(-0.1), Y(-0.05), X(0) - X(-0.1), Y(0.05) - Y(-0.05));
        c.strokeRect(X(0.07), Y(-0.015), X(0.135) - X(0.07), Y(0.05) - Y(-0.015));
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

      // Work zone: just left of the keyboard, where a board under test would sit.
      board.position.set(-1.62, deskSurf, 0.98);
      board.rotation.y = 0.3;
      board.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      scene.add(board);
      addPick('pi', { center: new THREE.Vector3(-1.62, deskSurf + 0.05, 0.98), size: [0.56, 0.14, 0.42], node: board });
    }

    // Table tennis bat leaning back, red rubber to the room, and a ball.
    {
      // A real blade is 150 x 157 mm: squarer than an ellipse across the top,
      // narrowing into the neck, its edge rounded. Rubbers are trimmed to it,
      // and a flared handle (turned, then flattened) clamps the neck.
      const BW = 0.40, BH = 0.42, T = 0.018, RT = 0.005, HL = 0.25;
      const outline = new THREE.Shape(Array.from({ length: 160 }, (_, i) => {
        const th = (i / 160) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
        let x = (BW / 2) * Math.sign(c) * Math.abs(c) ** 0.8;
        const y = (BH / 2) * Math.sign(s) * Math.abs(s) ** 0.8;
        if (y < 0) x *= 1 - 0.24 * (-y / (BH / 2)) ** 1.7;
        return new THREE.Vector2(x, y);
      }));
      const wood = new THREE.MeshStandardMaterial({ color: 0xd8ad74, roughness: 0.6, emissive: 0x2a1a0a, emissiveIntensity: 0.2 });
      // Rubber caps on a sponge whose edge shows, as on a real bat.
      const sponge = new THREE.MeshStandardMaterial({ color: 0xd99a2b, roughness: 0.9 });
      const bat = new THREE.Group();
      const bb = 0.002;
      const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: T - 2 * bb, bevelEnabled: true, bevelThickness: bb, bevelSize: 0.0016, bevelSegments: 3 }), wood);
      blade.position.z = -T / 2 + bb;
      bat.add(blade);
      const rb = 0.0008;
      const rubberGeo = new THREE.ExtrudeGeometry(outline, { depth: RT - 2 * rb, bevelEnabled: true, bevelThickness: rb, bevelSize: rb, bevelSegments: 2 });
      const red = new THREE.Mesh(rubberGeo, [new THREE.MeshPhysicalMaterial({
        color: 0x76050b, roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.35,
      }), sponge]);
      red.position.z = T / 2 + rb;
      bat.add(red);
      const backRubber = new THREE.Mesh(rubberGeo, [new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.45 }), sponge]);
      backRubber.position.z = -T / 2 - RT + rb;
      bat.add(backRubber);
      // The handle's profile, butt to crown; its top 0.05 overlaps the neck.
      const top = -BH / 2 + 0.05;
      const prof = [[0, 0.3], [0.035, 0.297], [0.0395, 0.286], [0.038, 0.268], [0.031, 0.215], [0.025, 0.16],
        [0.0228, 0.11], [0.0242, 0.06], [0.0285, 0.016], [0.022, 0.002], [0, 0]]
        .map(([r, d]) => new THREE.Vector2(r, top - d));
      // Light wood faces with dark inlays down each side (u 0.25 and 0.75
      // are the handle's edges once it is flattened).
      const hc = document.createElement("canvas");
      hc.width = 128; hc.height = 4;
      const hg = hc.getContext("2d");
      hg.fillStyle = "#b07a44"; hg.fillRect(0, 0, 128, 4);
      hg.fillStyle = "#3e2210"; hg.fillRect(22, 0, 20, 4); hg.fillRect(86, 0, 20, 4);
      const handleTex = new THREE.CanvasTexture(hc);
      handleTex.colorSpace = THREE.SRGBColorSpace;
      const handle = new THREE.Mesh(
        new THREE.LatheGeometry(prof, 64),
        new THREE.MeshStandardMaterial({ map: handleTex, roughness: 0.5, emissive: 0x1e1006, emissiveIntensity: 0.2, side: THREE.DoubleSide }),
      );
      handle.scale.z = 0.7;
      bat.add(handle);
      // The maker's lens on the handle's face.
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.011, 32), new THREE.MeshStandardMaterial({ color: 0xc9a245, roughness: 0.3, metalness: 0.7 }));
      lens.scale.set(0.8, 1.25, 1);
      lens.position.set(0, top - 0.055, 0.0242 * 0.7 + 0.0008);
      bat.add(lens);
      bat.position.y = BH / 2 + HL;

      // Pivot at the butt of the handle on the desk, leaning back ~56 deg from horizontal.
      const lean = new THREE.Group();
      lean.add(bat);
      // Leaned well back, so it shows its red face without standing tall
      // enough to cover the left monitor.
      lean.rotation.x = -1.0;
      const set = new THREE.Group();
      set.add(lean);
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 48, 32),
        new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.32, emissive: new THREE.Color(0xf4f1ea), emissiveIntensity: 0.12 }),
      );
      ball.position.set(-0.3, 0.055, 0.12);
      set.add(ball);
      // On a phone the monitor buttons sit where it would lean: move it to the end of the desk.
      set.position.set(-2.42, deskSurf, 0.98);
      set.rotation.y = 0.32;
      set.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      scene.add(set);
      S.batBall = ball;
      addPick('bat', { center: new THREE.Vector3(set.position.x - 0.04, deskSurf + 0.2, set.position.z + 0.02), size: [0.62, 0.42, 0.62], node: set });
    }

    if (!await breathe()) return;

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
    // pocket: a monitor's picture. The old one stays until the new one has loaded.
    const makeFace = (idx) => {
      const cv = document.createElement('canvas');
      cv.width = FACE.w; cv.height = FACE.h;
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
      let shown;
      const show = (n) => {
        if (n === shown) return;
        shown = n;
        const draw = (img) => {
          if (S.disposed || shown !== n) return;
          drawFace(cv.getContext('2d'), idx, n, img, { sans: fontStack(), mono: monoStack() });
          tex.needsUpdate = true;
        };
        const src = faceImage(idx, n);
        if (!src) { draw(null); return; }
        const img = new Image();
        img.src = src;
        img.decode().then(() => draw(img), () => draw(null));
      };
      show(-1);
      whenFonts(() => { const n = shown; shown = undefined; show(n); });
      return { mat: new THREE.MeshBasicMaterial({ map: tex, fog: false, toneMapped: false }), show };
    };
    // Things that can stand between the camera and a wall object.
    const occluders = [deskTop];

    for (const [idx, cfg] of MONITORS.entries()) {
      if (!await breathe()) return; // one monitor to a task: its note and glass are slow
      const id    = SCREEN_ORDER[idx];
      const color = new THREE.Color(0xffe2c8); // screen light, the same warm white on all three
      const group = new THREE.Group();
      group.position.set(...cfg.pos);
      group.rotation.y = cfg.rotY;

      const bezel = new THREE.Mesh(new RoundedBoxGeometry(BEZEL_W, BEZEL_H, 0.115, 3, 0.03), bezelMat);
      bezel.castShadow = true; group.add(bezel);

      const ib = new THREE.Mesh(new THREE.BoxGeometry(2.36, 1.34, 0.058), innerBezelMat);
      ib.position.z = 0.031; group.add(ib);

      const face = pocket ? makeFace(idx) : null;
      const hole = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN_W, SCREEN_H), face?.mat ?? holeMat);
      hole.position.z = SCREEN_Z;
      if (pocket) bezel.userData.sit = hole.userData.sit = idx;
      group.add(hole);
      occluders.push(bezel, hole);

      // The DOM screen, in a parallel scene with the same transform.
      if (!pocket) {
        const el = document.createElement('div');
        el.className = 'desk-screen';
        el.dataset.screen = id;
        el.style.width  = `${SCREEN_PX.w}px`;
        el.style.height = `${SCREEN_PX.h}px`;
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
      }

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
      const neck = new THREE.Mesh(new RoundedBoxGeometry(0.112, neckH, 0.112, 3, 0.025), standMat);
      neck.position.set(0, -BEZEL_H / 2 - neckH / 2, 0); group.add(neck);
      const base = new THREE.Mesh(new RoundedBoxGeometry(0.72, 0.052, 0.40, 3, 0.022), standMat);
      base.position.set(0, -0.81 - 0.42 - 0.026, 0); group.add(base);

      // One sticky note per monitor, stuck over the top edge of the bezel, each
      // with one thing that is on the bench right now.
      {
        const NOTE = [['buoy', 'glacial lakes'], ['CubePalm', 'hand signs'], ['mech design', 'paper']][idx];
        const nc = document.createElement('canvas');
        paper(nc, 512, 512);
        // The title in marker, then lines of scrawl under it: loops of a
        // prolate cycloid, a few letters a word, some tall, so from across
        // the room it reads as a note full of writing.
        const drawNote = () => {
          const c = nc.getContext('2d');
          c.fillStyle = ['#e9c75a', '#9ad8d2', '#e9c75a'][idx]; c.fillRect(0, 0, 512, 512);
          c.fillStyle = 'rgba(0,0,0,0.07)'; c.fillRect(0, 0, 512, 64);
          c.fillStyle = c.strokeStyle = '#231a12';
          c.lineCap = c.lineJoin = 'round';
          let px = 104;
          do c.font = `800 ${px--}px ${fontStack()}`; while (c.measureText(NOTE[0]).width > 430 && px > 40);
          c.save(); c.translate(40, 172); c.rotate(-0.03); c.fillText(NOTE[0], 0, 0); c.restore();
          c.lineWidth = 7;
          c.beginPath(); c.moveTo(42, 200); c.quadraticCurveTo(200, 190, Math.min(470, 52 + c.measureText(NOTE[0]).width), 196); c.stroke();
          let seed = 11 + idx * 37;
          const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
          px = 52;
          do c.font = `600 ${px--}px ${fontStack()}`; while (c.measureText(NOTE[1]).width > 430 && px > 24);
          c.fillText(NOTE[1], 42, 268);
          c.lineWidth = 6;
          [[336, 420], [400, 440], [464, 260]].forEach(([y, w]) => {
            c.beginPath();
            let x = 42;
            while (x < 42 + w - 30) {
              const n = 2 + Math.floor(rnd() * 5);
              let th = 0;
              c.moveTo(x, y);
              for (let l = 0; l < n; l++) {
                const hh = rnd() < 0.22 ? 44 : 22 + rnd() * 6;
                for (let k = 0; k < 14; k++) {
                  th += Math.PI / 7;
                  c.lineTo(x + th * 3.6 - 8 * Math.sin(th), y - (1 - Math.cos(th)) * hh / 2);
                }
              }
              x += th * 3.6 + 22 + rnd() * 10;
            }
            c.stroke();
          });
        };
        drawNote();
        const noteTex = new THREE.CanvasTexture(nc);
        noteTex.colorSpace = THREE.SRGBColorSpace;
        noteTex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
        whenFonts(() => { drawNote(); noteTex.needsUpdate = true; });
        const note = new THREE.Mesh(
          new THREE.PlaneGeometry(0.22, 0.22),
          new THREE.MeshStandardMaterial({ map: noteTex, roughness: 0.95, emissive: 0xffffff, emissiveMap: noteTex, emissiveIntensity: 0.2, side: THREE.DoubleSide }),
        );
        const nx = [0.82, -0.86, 0.8][idx];
        note.position.set(nx, BEZEL_H / 2 + 0.03, 0.0595);
        note.rotation.z = [0.06, -0.08, 0.05][idx];
        group.add(note);
        const turn = new THREE.Euler(0, cfg.rotY, 0);
        const world = new THREE.Vector3(nx, BEZEL_H / 2 + 0.03, 0.08).applyEuler(turn).add(new THREE.Vector3(...cfg.pos));
        // A click flies to this note, square on and a little above, close
        // enough that the note fills almost a third of the frame.
        addPick(['note-buoy', 'note-cubepalm', 'note-paper'][idx], {
          center: world, size: [0.26, 0.26, 0.06],
          normal: new THREE.Vector3(0, 0.16, 1).applyEuler(turn).normalize(),
          dist: 0.22 / (0.3 * 2 * TAN),
        });
      }

      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.75, 12), cableMat);
      cable.position.set(0.3, -0.81 - 0.58, 0.04);
      cable.rotation.z = 0.12; group.add(cable);

      // The screen's own light on the desk, in its accent colour.
      const ml = new THREE.PointLight(color, 1.4, 5.5, 2.0);
      ml.position.set(cfg.pos[0], 1.42, 1.0);
      scene.add(ml);
      S.monLights.push(ml);

      scene.add(group);
      S.screens.push({ glowMat, glareMat, show: face?.show });
    }

    if (!await breathe()) return;

    // ══════════════════════════════════════════════════
    // DUST IN THE LAMP'S BEAM
    // ══════════════════════════════════════════════════
    // Dust only shows where light catches it: the motes live in the lamp's
    // cone, wander slowly, glint as they turn, and go when the lamp goes off.
    const DC = lite ? 40 : 90;
    const beamFrom = lampLight.position.clone();
    const beamAxis = lampLight.target.position.clone().sub(beamFrom);
    const beamLen = beamAxis.length(); beamAxis.normalize();
    const beamU = new THREE.Vector3().crossVectors(beamAxis, new THREE.Vector3(0, 1, 0)).normalize();
    const beamV = new THREE.Vector3().crossVectors(beamU, beamAxis);
    const dBase = new Float32Array(DC * 3), dPh = new Float32Array(DC * 4), dGlint = new Float32Array(DC);
    for (let i = 0; i < DC; i++) {
      const u = 0.15 + Math.random() * 0.75;                  // clear of the bulb and the desk
      const rMax = u * beamLen * 0.45;                         // the bright core of the cone
      const r = Math.sqrt(Math.random()) * rMax, a = Math.random() * Math.PI * 2;
      const p = beamFrom.clone().addScaledVector(beamAxis, u * beamLen)
        .addScaledVector(beamU, Math.cos(a) * r).addScaledVector(beamV, Math.sin(a) * r);
      dBase.set([p.x, p.y, p.z], i * 3);
      dGlint[i] = 1 - 0.6 * (r / rMax);
      dPh.set([Math.random() * 6.3, Math.random() * 6.3, 0.3 + Math.random() * 0.5, 0.6 + Math.random() * 2.2], i * 4);
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dBase.slice(), 3).setUsage(THREE.DynamicDrawUsage));
    dustGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(DC * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const dustMat = new THREE.PointsMaterial({
      map: steamTex, size: 0.03, vertexColors: true, transparent: true, opacity: 0,
      depthWrite: false, blending: THREE.AdditiveBlending,
    });
    S.dust = new THREE.Points(dustGeo, dustMat);
    S.dust.frustumCulled = false; // positions move every frame; the bounds never get recomputed
    scene.add(S.dust);
    S.dustGeo = dustGeo;

    // ══════════════════════════════════════════════════
    // RENDER LOOP
    // ══════════════════════════════════════════════════
    // ══════════════════════════════════════════════════
    // WALL OBJECTS — hover, focus, open
    // ══════════════════════════════════════════════════
    // ══════════════════════════════════════════════════
    // REAL MODELS (Poly Haven, CC0), swapped in once loaded
    // ══════════════════════════════════════════════════
    // The hand-built stand-ins render first; each real model replaces the
    // children of the same group, so picking and reactions keep working.
    // Files are in public/models, optimised to WebP textures and meshopt.
    // The still stays up until the models are in (or have failed), and at most
    // READY_CAP: no stand-in is ever seen swapping for its model unless the
    // network is slow.
    let modelEnv = null;
    let pending = 3;
    const reveal = () => { if (!S.disposed) mount.dataset.ready = 'true'; };
    // Not while the pre-upload below is drawing the room a few objects at a time.
    const landed = () => { if (--pending === 0 && !S.compiling) reveal(); };
    const loadModels = () => {
      if (S.disposed) return;
      if (modelEnv) for (const m of S.envMats) { m.envMap = modelEnv; m.envMapIntensity = 0.55; m.needsUpdate = true; }
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      // Scale to a target size on one axis, sit it on y = 0, centre it on x and z.
      const place = (url, group, { size, axis = 'y', rotY = 0, offset = [0, 0, 0], env = 0.7, after }) => {
        loader.load(url, (gltf) => {
          if (S.disposed || !group) return;
          const model = gltf.scene;
          model.rotation.y = rotY;
          model.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(model);
          const dim = box.getSize(new THREE.Vector3());
          const k = size / dim[axis];
          model.scale.setScalar(k);
          model.updateMatrixWorld(true);
          box.setFromObject(model);
          const c = box.getCenter(new THREE.Vector3());
          model.position.set(-c.x + offset[0], -box.min.y + offset[1], -c.z + offset[2]);
          model.traverse((o) => {
            if (!o.isMesh) return;
            o.castShadow = true;
            o.receiveShadow = true;
            if (o.material) { o.material.envMap = modelEnv; o.material.envMapIntensity = env; }
          });
          // Its shaders link off the main thread, lit as the room is, before it
          // shows: linked on its first frame instead, the scroll stalled.
          linked(renderer.compileAsync(model, camera, scene)).then(() => {
            if (S.disposed) return;
            group.children.forEach((ch) => { ch.visible = false; });
            group.add(model);
            after?.(model);
            shadowsFor(0);
            if (still) S.renderStill?.();
            landed();
          });
        }, undefined, landed);
      };
      place('/models/plant.glb', plant, { size: 0.42 });
      // Monster Ultra White by prajwalk12 on Sketchfab (Standard licence), at 122.7 mm.
      // The great wall of Monster, in miniature: one can out front, five empties
      // stacked behind it, three and two, as in the photo on its card. The
      // clones share the loaded geometry and textures.
      place('/models/monster.glb', S.canGroup, {
        size: 0.252,
        rotY: 1.5, // claws toward the room
        env: 0.45, // less glare under the lamp
        after: (model) => {
          const D = 0.138, H = 0.252; // can diameter and height in scene units
          const WALL = [[0.02, 0, -0.2, 0.3], [0.02 + D, 0, -0.2, -0.4], [0.02 + 2 * D, 0, -0.2, 0.9], [0.02 + D / 2, H, -0.2, -0.2], [0.02 + 1.5 * D, H, -0.2, 0.5]];
          for (const [x, y, z, r] of WALL) {
            const c = model.clone();
            c.position.x += x; c.position.y += y; c.position.z += z;
            c.rotation.y += r;
            S.canGroup.add(c);
          }
        },
      });
      place('/models/lamp.glb', S.lampGroup, {
        size: 1.05,
        rotY: Math.PI / 2 - 0.4,
        // The bulb has its own material: make it the part that glows.
        after: (model) => model.traverse((o) => {
          if (o.isMesh && /light/i.test(o.material?.name || '')) {
            o.material.emissive = new THREE.Color(0xffd9a0);
            o.material.emissiveIntensity = 2;
            S.lampGlowMat = o.material;
            // The halo moves to the model's bulb (place() hid it with the old lamp).
            S.lampGroup.updateMatrixWorld(true);
            S.lampHalo.position.copy(S.lampGroup.worldToLocal(new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3())));
            S.lampHalo.visible = true;
          }
        }),
      });
    };
    // After mount; the still covers the room meanwhile. The env map goes on
    // first, since it changes the metals' shaders, then every shader links off
    // the main thread before the first frame: a first render links them all at
    // once, seconds on some GPUs, and the hero above froze mid-flight behind it
    // (the room builds on the first pointer move).
    S.compiling = true;
    // At most 4 s: a lost context never reports its programs ready.
    const linked = (p) => Promise.race([p.catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
    // The overhead lamp's shadow has shaders of its own (one for single things, one for
    // instanced ones), which compileAsync(scene) knows nothing of. three shares programs by
    // what they are, so a stand-in for each links the ones the shadow pass will ask for.
    const linkShadows = () => {
      if (lite) return undefined;
      const stage = new THREE.Group(), box = new THREE.BoxGeometry(), dist = () => new THREE.MeshDistanceMaterial({ side: THREE.BackSide });
      stage.add(new THREE.Mesh(box, dist()), new THREE.InstancedMesh(box, dist(), 1));
      const { fog } = scene;
      scene.fog = null; // as in the shadow pass
      renderer.setRenderTarget(new THREE.WebGLRenderTarget(1, 1));
      const done = renderer.compileAsync(stage, camera, scene);
      renderer.setRenderTarget(null);
      scene.fog = fog;
      return done;
    };
    // Every picture, then every object, goes up to the GPU a few at a time, while the still
    // covers the room: the first frame would send them all at once.
    const upload = async () => {
      const rest = () => new Promise((r) => setTimeout(r, 16));
      const maps = new Set();
      scene.traverse((o) => [o.material].flat().forEach((m) => m && Object.values(m).forEach((v) => v?.isTexture && maps.add(v))));
      let t = performance.now();
      for (const map of maps) {
        if (S.disposed) return;
        renderer.initTexture(map);
        if (performance.now() - t > 6) { await rest(); t = performance.now(); }
      }
      // From where the first frame will look: left at the origin, the camera
      // culled most of the room, so its geometry all went up in that first
      // frame instead, as the visitor began to scroll.
      camera.position.copy(S.overview.pos);
      camera.lookAt(S.overview.look);
      // Lights stay on throughout: how many there are is part of every shader.
      const lit = (o) => { let l = false; o.traverse((x) => { l ||= x.isLight; }); return l; };
      const things = scene.children.filter((o) => o.visible && !lit(o));
      things.forEach((o) => { o.visible = false; });
      // (The cap may show the room first: then the rest goes up in one frame.)
      for (let i = 0; i < things.length && !S.disposed && !mount.dataset.ready;) {
        t = performance.now();
        const some = things.slice(i, i += 4);
        some.forEach((o) => { o.visible = true; });
        renderer.shadowMap.needsUpdate = true;
        renderer.render(scene, camera);
        some.forEach((o) => { o.visible = false; });
        await rest();
      }
      things.forEach((o) => { o.visible = true; });
      renderer.shadowMap.needsUpdate = true;
    };
    const modelsTimer = setTimeout(async () => {
      modelEnv = await loadRoomEnv().catch(() => null); // without it the metals are only a little plainer
      if (S.disposed) { modelEnv?.dispose(); return; }
      loadModels();
      linked(Promise.all([renderer.compileAsync(scene, camera), linkShadows()])).then(upload).then(() => {
        S.compiling = false;
        if (S.disposed) return;
        if (pending === 0) reveal();
        if (still) renderStill(); else start();
      });
    }, 0);
    const readyTimer = setTimeout(reveal, READY_CAP);

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const deskProxies = Object.values(PICK).flatMap((o) => o.proxies);
    const pickList = [...Object.values(WALL).map((o) => o.hit), ...deskProxies, ...occluders];
    const emitWall = (ev) => { onWallRef.current?.(ev); };
    const aim = (e) => {
      const rect = mount.getBoundingClientRect();
      ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, ((e.clientY - rect.top) / rect.height) * -2 + 1);
      raycaster.setFromCamera(ndc, camera);
      return raycaster.intersectObjects(pickList, false);
    };
    // The thing under the pointer, or null. Only from the overview, never
    // through a monitor (DOM screens are behind the canvas, so a click on one
    // still bubbles here) and only if nothing else is in the way.
    const pick = (e) => {
      if (S.docked >= 0.05 || e.target.closest?.('.desk-screen, .desk-tag, .wall-panel, .desk-switch')) return null;
      const ud = aim(e)[0]?.object.userData;
      return ud?.wallId || ud?.pickId || null;
    };
    const setHover = (id) => {
      if (id === S.hover) return;
      S.hover = id;
      mount.style.cursor = id ? 'pointer' : '';
      emitWall({ type: 'hover', id });
    };
    const focus = (id) => {
      S.focus = id;
      S.open = false;
      S.focusLift = frameRef?.current?.()?.lift || 0;
      emitWall({ type: 'focus', id });
    };
    const release = () => {
      if (!S.focus) return;
      S.focus = null;
      S.open = false;
      emitWall({ type: 'release', id: null });
    };
    // The drone's flight, click to touchdown, in seconds.
    const DRONE_FLY = 7.5;
    const ease = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
    // Things that only react, and the keyboard, which opens the console.
    const REACT_ONLY = new Set(['plant', 'mouse', 'scarf', 'lamp']);
    setDaylight(daylight(mumbaiHour()));
    const dayTimer = setInterval(() => { setDaylight(daylight(mumbaiHour())); if (still) { S.drawWindow(); S.setClock?.(); S.renderStill?.(); } }, 60000);
    // The city's windows change every few seconds (only while it animates).
    const winTimer = still ? 0 : setInterval(() => { if (S.running) S.drawWindow(); }, 4000);
    const react = (id) => {
      const o = PICK[id];
      const busy = o && o.react >= 0 && id === 'drone' && S.t - o.react < DRONE_FLY;
      if (o && !busy) o.react = S.t;
      shadowsFor(id === 'drone' ? DRONE_FLY + 0.3 : 2.6); // the reactions below run for 2.5 s
      if (id === 'lamp') S.lampOn = S.lampOn ? 0 : 1;
      if (id === 'fuel') for (let i = 0; i < 8; i++) spawnSteamPuff();
      if (id === 'window' && S.winPlane.t0 < 0) S.winPlane.next = S.t; // a plane, now
    };
    const camRight = new THREE.Vector3(), camUp = new THREE.Vector3(0, 1, 0), toCam = new THREE.Vector3();

    let steamSpawnTimer = 0;
    let muFlickerTimer = 0;
    let nextFlickerAt = 4 + Math.random() * 6;
    const pace = gpuPace(renderer.getContext());
    const restGap = pocket ? 1000 / 31 : IDLE_GAP; // a phone saves its battery
    const LAMBDA = still ? 3.2 : 7; // camera damping, 1/s

    const tick = (now) => {
      if (S.disposed) return;
      if (!still) {
        if (!S.running) return;
        S.raf = requestAnimationFrame(tick);
        // A camera that has settled needs no more than half of 144 Hz; one on the
        // move (off its target) draws every frame.
        if (now - S.last < restGap && camera.position.distanceToSquared(S.targetPos) < 2.5e-5) return;
        if (!pace.ready()) return;
      }
      const dt = still ? 0 : Math.min((now - S.last) / 1000, 0.1);
      S.last = now;
      S.t += dt;
      const t = S.t;
      const step = dt * 60; // old per-frame constants were tuned at 60fps

      // Motes wander in the beam and glint as they turn.
      const dp = S.dustGeo.attributes.position.array, dc = S.dustGeo.attributes.color.array;
      for (let i = 0; i < DC; i++) {
        const a = dPh[i * 4], b = dPh[i * 4 + 1], w = dPh[i * 4 + 2], g = dPh[i * 4 + 3];
        dp[i * 3]     = dBase[i * 3]     + Math.sin(t * w * 0.5 + a) * 0.06;
        dp[i * 3 + 1] = dBase[i * 3 + 1] + Math.sin(t * w * 0.37 + b) * 0.05;
        dp[i * 3 + 2] = dBase[i * 3 + 2] + Math.cos(t * w * 0.43 + a + b) * 0.06;
        const k = dGlint[i] * (0.25 + 0.75 * Math.max(0, Math.sin(t * g + a)) ** 3);
        dc[i * 3] = k; dc[i * 3 + 1] = k * 0.85; dc[i * 3 + 2] = k * 0.63;
      }
      S.dustGeo.attributes.position.needsUpdate = true;
      S.dustGeo.attributes.color.needsUpdate = true;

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
        const rawOpacity = progress < 0.3 ? (progress / 0.3) * 0.22 : (1 - (progress - 0.3) / 0.7) * 0.22;
        p.mat.opacity = Math.max(0, rawOpacity);
        const s = p.baseScale * (1 + progress * 2.4);
        p.sprite.scale.set(s, s, 1);
        p.sprite.position.y += 0.0045 * step;
        p.sprite.position.x += (p.vx + Math.sin(t * 1.4 + p.wobblePhase) * 0.0003) * step;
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
          muGlow.intensity = 0.04;
          muWallSpill.intensity = 0.1;
          await new Promise((r) => setTimeout(r, 60));
          if (!S.muSign || S.disposed) return;
          S.muSign.mat.opacity = 0.98;
          if (S.muSign.glowMat) S.muSign.glowMat.opacity = 0.25;
          muGlow.intensity = 1.9 * MUK;
          muWallSpill.intensity = 0.58;
          await new Promise((r) => setTimeout(r, 40));
          if (!S.muSign || S.disposed) return;
          S.muSign.mat.opacity = 0.06;
          if (S.muSign.glowMat) S.muSign.glowMat.opacity = 0.02;
          muGlow.intensity = 0.02;
          muWallSpill.intensity = 0.07;
          await new Promise((r) => setTimeout(r, 80));
          if (!S.muSign || S.disposed) return;
          S.muSign.mat.opacity = 0.98;
          if (S.muSign.glowMat) S.muSign.glowMat.opacity = 0.24 + Math.sin(t * 1.1) * 0.03;
          muGlow.intensity = (1.9 + Math.sin(t) * 0.1) * MUK;
          muWallSpill.intensity = 0.56 + Math.sin(t * 0.8) * 0.04;
        };
        doFlicker();
      }
      if (S.muSign && S.muSign.mat.opacity > 0.5) {
        if (S.muSign.glowMat) {
          S.muSign.glowMat.opacity = 0.23 + Math.sin(t * 0.9) * 0.03;
        }
        muGlow.intensity = 1.9 * MUK * (1.0 + Math.sin(t * 0.7) * 0.06);
        muWallSpill.intensity = 0.54 + Math.sin(t * 0.6) * 0.04;
      }

      // The window: masts blink at night; now and then a plane crosses,
      // descending, its strobe flashing.
      if (S.winRed) S.winRed.opacity = S.winNight && (t % 1.6) < 0.8 ? 0.95 : 0;
      if (S.winPlane) {
        const P = S.winPlane, DUR = 14;
        if (P.t0 < 0 && t > P.next) P.t0 = t;
        if (P.t0 >= 0) {
          const k = (t - P.t0) / DUR;
          if (k > 1) { P.t0 = -1; P.next = t + 18 + Math.random() * 30; P.group.visible = false; }
          else {
            // Right to left across the upper sky, descending toward the airport.
            const x0 = WIN.x + WIN.w / 2 - 0.05, x1 = WIN.x - WIN.w / 2 + 0.05;
            const x = x0 + (x1 - x0) * k;
            P.group.visible = true;
            P.group.position.x = x;
            P.group.position.y = WIN.y + WIN.h * (0.34 - k * 0.14);
            P.group.rotation.z = Math.atan2(WIN.h * 0.14, WIN.w - 0.1); // nose down along the path
            const edge = Math.min(1, k * 12, (1 - k) * 12); // in and out at the frame
            if (S.winNight) {
              P.bodyMat.opacity = 0.14 * edge;
              P.strobe.opacity = ((t % 1.1) < 0.07 ? 1 : 0) * edge;
              P.portL.opacity = P.stbdL.opacity = 0.9 * edge;
              P.trailMat.opacity = 0;
            } else {
              P.bodyMat.opacity = 0.92 * edge;
              P.strobe.opacity = P.portL.opacity = P.stbdL.opacity = 0;
              // The contrail grows behind it, never past the frame.
              P.trail.scale.x = Math.max(0.001, Math.min(x0 - x, 0.6, x0 + 0.05 - x - 0.035));
              P.trailMat.opacity = 0.45 * edge;
            }
          }
        }
      }

      // Pressed keys dip and glow, then fade back.
      for (const k of S.kbLit) {
        const u = k.userData, age = S.t - u.t0;
        u.flash.emissiveIntensity = 1.5 * Math.exp(-age * 4);
        k.position.y = u.y0 - 0.009 * Math.max(0, 1 - age * 7);
        if (age > 1.2) { k.material = u.base; k.position.y = u.y0; S.kbLit.delete(k); }
      }

      // Dev board LED: two short blinks, then a pause.
      const ledOn = still || (t % 2.4) < 0.09 || ((t % 2.4) > 0.22 && (t % 2.4) < 0.31);
      boardLedMat.emissiveIntensity = ledOn ? 2.4 : 0.05;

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
      if (pocket) {
        // Until the first swipe the view drifts a little, to show there is more to the sides.
        const sway = S.swiped || S.focus ? 0 : Math.sin(t * 0.55) * 0.8 * Math.max(0, Math.min(1, (14 - t) / 3));
        if (docked > 0.9) S.look = 0;
        const x = (S.look + sway) * free;
        S.targetPos.x += x; S.targetLook.x += x;
        S.shiftTo.copy(S.dockShift).multiplyScalar(docked);
        S.shiftTo.y += S.overShift * free;
        for (let i = 0; i < 3; i++) S.screens[i].show((f.w[i] || 0) > 0.5 ? f.items[i] : -1);
      }
      // A pick made from the keyboard at a monitor, now that the view has stepped back.
      if (S.pending && docked < 0.05) { const id = S.pending; S.pending = null; onPickEvent({ detail: { id } }); }
      // Dust in front of a docked screen reads as dead pixels on it.
      S.dust.visible = docked < 0.6;

      // A wall object in focus overrides the scroll pose until scroll moves.
      if (S.focus && (docked > 0.05 || Math.abs((f.lift || 0) - S.focusLift) > 0.05)) release();
      if (S.hover && docked >= 0.05) setHover(null);
      if (S.focus && WALL[S.focus]) {
        const o = WALL[S.focus];
        const d = Math.max(o.h / ((pocket && camera.aspect < 1 ? 0.42 : 0.66) * 2 * TAN), o.w / ((pocket && camera.aspect > 1 ? 0.42 : 0.85) * 2 * TAN * camera.aspect));
        S.targetLook.copy(o.center);
        S.targetPos.copy(o.center).z += d;
        // With the side panel open, slide so the object sits in the free space
        // to the left of the panel (440px wide, docked right).
        if (S.open && camera.aspect > 1 && !pocket) {
          const shift = (Math.min(460, mount.clientWidth * 0.45) / mount.clientWidth) * d * TAN * camera.aspect;
          S.targetLook.x += shift; S.targetPos.x += shift;
        }
      } else if (S.focus && PICK[S.focus]) {
        // Lean in on a desk object from the overview's direction, and leave room
        // for its tag: to the right on wide screens, below on tall ones.
        const o = PICK[S.focus];
        const d = o.dist ? o.dist * (pocket ? 1.25 : 1) : THREE.MathUtils.clamp(o.radius * (pocket ? 4.6 : 3.4), 1.0, pocket ? 3.6 : 2.6);
        if (o.normal) toCam.copy(o.normal);
        else toCam.copy(S.overview.pos).sub(o.center).normalize();
        S.targetLook.copy(o.center);
        S.targetPos.copy(o.center).addScaledVector(toCam, d);
        camRight.crossVectors(toCam, camUp).normalize().negate();
        if (mode === 'pinned') {
          const shift = d * TAN * camera.aspect * 0.34;
          S.targetLook.addScaledVector(camRight, shift); S.targetPos.addScaledVector(camRight, shift);
        }
      }
      // On a phone the card covers the lower half (or the right one): the object sits in the other.
      if (pocket && S.focus) S.shiftTo.set(camera.aspect < 1 ? 0 : -0.24, camera.aspect < 1 ? -0.2 : 0);
      for (const id in WALL) {
        const o = WALL[id];
        o.hl += ((S.hover === id ? 1 : 0) - o.hl) * (1 - Math.exp(-dt * 10));
        o.apply(o.hl);
        if (o.setDim) {
          const want = S.open && S.focus && S.focus !== id ? 1 : 0;
          o.dim += (want - o.dim) * (1 - Math.exp(-dt * 8));
          o.setDim(o.dim);
        }
      }
      if (S.scarf) S.scarf.visible = !(S.open && S.focus === 'united');
      S.setClock?.();
      // Desk things: a small lift on hover, and their own reaction to a click.
      for (const id in PICK) {
        const o = PICK[id];
        o.hl += ((S.hover === id || S.focus === id ? 1 : 0) - o.hl) * (1 - Math.exp(-dt * 10));
        if (o.apply) o.apply(o.hl);
        else if (o.node && o.base) o.node.scale.copy(o.base).multiplyScalar(1 + 0.06 * o.hl);
        const age = o.react >= 0 ? S.t - o.react : 99;
        if (age < 2.5 && o.node) {
          const fall = Math.exp(-age * 2.6);
          if (id === 'plant') o.node.rotation.z = Math.sin(age * 22) * 0.12 * fall;
          if (id === 'mouse') o.node.position.x = 1.48 + Math.sin(age * 30) * 0.03 * fall;
          if (id === 'cubes') o.node.rotation.y = 0.45 + Math.sin(age * 14) * 0.08 * fall;
        }
        if (id === 'bat' && S.batBall) {
          S.batBall.position.y = 0.055 + (age < 2.5 ? Math.abs(Math.sin(age * 7)) * 0.32 * Math.exp(-age * 1.6) : 0);
        }
      }
      // The drone: props spin up, it lifts off, hovers with a little drift and
      // a look round, comes down and spins down.
      if (S.drone) {
        const D = S.drone;
        const age = PICK.drone.react >= 0 ? S.t - PICK.drone.react : 99;
        const a = age < DRONE_FLY ? age : -1;
        const spin = a < 0 ? 0 : Math.min(1, a / 0.7, (DRONE_FLY - a) / 0.9);
        const up = a < 0 ? 0 : ease((a - 0.8) / 1.3) * (1 - ease((a - (DRONE_FLY - 2.4)) / 1.5));
        D.fly.position.set(Math.sin(a * 0.9) * 0.06 * up, up * (0.46 + Math.sin(a * 2.3) * 0.02), Math.sin(a * 0.7 + 1) * 0.05 * up);
        D.fly.rotation.y = Math.sin(a * 0.6) * 0.7 * up;
        D.fly.rotation.x = Math.sin(a * 1.1) * 0.05 * up;
        for (const p of D.props) p.prop.rotation.y += p.dir * spin * 60 * dt;
        D.discMat.opacity = spin * 0.2;
        D.ledMat.color.setHex(a >= 0 && (t % 1) < 0.5 ? 0x3cff6a : 0x18301a);
      }
      if (S.scarf) {
        const age = PICK.scarf.react >= 0 ? S.t - PICK.scarf.react : 99;
        S.scarf.rotation.z = Math.sin(t * 0.7) * 0.012 + (age < 4 ? Math.sin(age * 5) * 0.09 * Math.exp(-age * 1.1) : 0);
      }
      // The lamp eases on and off.
      S.lampK += (S.lampOn - S.lampK) * (1 - Math.exp(-dt * 8));
      lampLight.intensity = 9 * S.lampK;
      lampBulbMat.emissiveIntensity = 0.1 + 2.3 * S.lampK;
      if (S.lampGlowMat) S.lampGlowMat.emissiveIntensity = 0.05 + 2 * S.lampK;
      S.lampHalo.material.opacity = 0.5 * S.lampK;
      S.dust.material.opacity = 0.9 * S.lampK;

      // A little mouse parallax, only while looking at the whole desk.
      const par = S.focus ? 0 : free;
      S.mouse.lerp(S.mouseTarget, 1 - Math.exp(-dt * 5));
      S.targetPos.x  += S.mouse.x * 0.26 * par;
      S.targetPos.y  += S.mouse.y * 0.13 * par;
      S.targetLook.x += S.mouse.x * 0.07 * par;

      const k = S.snap ? 1 : 1 - Math.exp(-dt * LAMBDA);
      S.snap = false;
      if (pocket) {
        S.shift.lerp(S.shiftTo, k);
        camera.setViewOffset(W, H, -S.shift.x * W, -S.shift.y * H, W, H);
      }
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
        S.monLights[i].intensity      = (1.3 + w * 1.0) * S.monK;
      }

      overheadLight.intensity = 8.0 + Math.sin(t * 0.42) * 0.2;

      if (t < shadowUntil) renderer.shadowMap.needsUpdate = true;
      if (!still) {
        // Moving frames may step the resolution down; a camera at rest (the
        // mouse's small parallax aside) always renders at full resolution.
        const gap = camera.position.distanceToSquared(S.targetPos);
        if (gap > 0.09) settle = 0; else if (gap < 0.0025) settle += dt;
        if (settle > 0.3) setPR(PR_MAX);
        else { setPR(motionPR); adaptResolution(dt); }
      }
      renderer.render(scene, camera);
      cssRenderer?.render(cssScene, camera);
      pace.sent();
    };

    // Dynamic resolution, for moving frames only: average the frame time (true
    // GPU time, since `pace` waits for each frame) over half-second windows of
    // camera movement, and under ~45 fps go straight to the ratio that would
    // make it; it only ever steps down. Once the camera settles the room is
    // drawn at full resolution again (a still picture can take a slower frame;
    // a blurry one reads as unfinished). The window after a change, and the
    // first loading one, are skipped.
    let prTime = 0, prFrames = 0, prSkip = 1;
    let motionPR = PR_MAX, settle = 1;
    const setPR = (pr) => {
      if (pr === pixelRatio) return;
      pixelRatio = pr;
      renderer.setPixelRatio(pr);
    };
    const adaptResolution = (dt) => {
      if (motionPR <= PR_MIN) return;
      prTime += dt; prFrames += 1;
      if (prTime < 0.5) return;
      const avg = prTime / prFrames;
      prTime = 0; prFrames = 0;
      if (prSkip > 0) { prSkip -= 1; return; }
      if (avg < 1 / 45) return;
      motionPR = Math.max(PR_MIN, Math.min(motionPR - 0.125, Math.round(motionPR * Math.sqrt(1 / 55 / avg) * 8) / 8));
      setPR(motionPR);
      prSkip = 1;
    };

    const start = () => {
      if (still || S.running || S.disposed || S.compiling || !S.inView || document.hidden) return;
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
    // pocket: a sideways swipe looks round the room (up and down still scrolls the page).
    let swipe = null;
    const onSwipeStart = (e) => { swipe = { x: e.clientX, look: S.look, moved: false }; };
    const onSwipe = (e) => {
      if (!swipe || !e.buttons) return;
      const dx = e.clientX - swipe.x;
      if (!swipe.moved && Math.abs(dx) < 8) return;
      swipe.moved = S.swiped = true;
      if (S.docked >= 0.05 || S.focus) return;
      // A little more than the finger's own distance across the desk.
      const perPx = (2 * (S.overview.pos.z - MON_Z) * TAN * camera.aspect) / mount.clientWidth;
      S.look = THREE.MathUtils.clamp(swipe.look - dx * perPx * 1.25, -S.lookMax, S.lookMax);
    };
    const onPointerMove = (e) => {
      if (pocket) { onSwipe(e); return; }
      const rect = mount.getBoundingClientRect();
      S.mouseTarget.set(
        ((e.clientX - rect.left) / rect.width)  *  2 - 1,
        ((e.clientY - rect.top)  / rect.height) * -2 + 1,
      );
      setHover(pick(e));
    };
    const onPointerLeave = () => setHover(null);
    const onClick = (e) => {
      if (pocket) {
        if (swipe?.moved) return;
        const first = aim(e)[0]?.object.userData;
        if (!S.focus && first?.sit !== undefined) { emitWall({ type: 'sit', index: first.sit }); return; }
        const it = pick(e);
        if (it && WALL[it] && S.focus !== it) { onPickEvent({ detail: { id: it } }); return; } // one tap, not two
      }
      const id = pick(e);
      if (id === 'keyboard') { window.dispatchEvent(new Event('jg:console')); return; }
      if (id && REACT_ONLY.has(id)) { react(id); return; }
      if (id && PICK[id]) { react(id); if (S.focus !== id) focus(id); return; }
      if (!S.focus) { if (id) focus(id); return; }
      if (id === S.focus) { S.open = true; emitWall({ type: 'open', id }); }
      else if (id) focus(id);
      else release();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') release();
      if (S.running) S.pressKey(e.code);
    };
    // The same actions without a pointer: DevStudio's keyboard row dispatches
    // 'desk:pick' with an id. Wall objects open their panel straight away.
    const onPickEvent = (e) => {
      const id = e.detail?.id;
      if (!id) return;
      // At a monitor the camera is not on the room: go back to the wide view first.
      if (S.docked >= 0.05 && id !== 'keyboard') {
        const desk = document.getElementById('desk');
        S.pending = id;
        if (window.__lenis) window.__lenis.scrollTo(desk, { immediate: true, force: true });
        else desk.scrollIntoView();
        return;
      }
      if (id === 'keyboard') { window.dispatchEvent(new Event('jg:console')); return; }
      if (REACT_ONLY.has(id)) { react(id); return; }
      if (PICK[id]) { react(id); if (S.focus !== id) focus(id); return; }
      if (WALL[id]) {
        if (S.focus !== id) focus(id);
        if (id !== 'quote') { S.open = true; emitWall({ type: 'open', id }); }
      }
    };
    const onLost = () => { if (!S.disposed) onFail?.(); }; // the phone took the graphics back
    if (!still) {
      if (pocket) {
        mount.addEventListener('pointerdown', onSwipeStart, { passive: true });
        renderer.domElement.addEventListener('webglcontextlost', onLost);
      }
      mount.addEventListener('pointermove', onPointerMove, { passive: true });
      mount.addEventListener('pointerleave', onPointerLeave);
      mount.addEventListener('click', onClick);
      window.addEventListener('keydown', onKey);
      window.addEventListener('desk:wall-release', release);
      window.addEventListener('desk:pick', onPickEvent);
    }

    // Focusing something inside a screen can make the browser scroll the
    // clipped DOM layer to "reveal" it, which would slide every monitor's
    // content off its monitor. Pin it back.
    const onCssScroll = () => { cssEl.scrollTop = 0; cssEl.scrollLeft = 0; };
    cssEl?.addEventListener('scroll', onCssScroll);

    const ro = new ResizeObserver(() => {
      const w = mount.clientWidth, h = mount.clientHeight;
      if (!w || !h || (w === W && h === H)) return; // it reports once on observing, too
      W = w; H = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      cssRenderer?.setSize(w, h);
      computePoses(w, h);
      S.snap = true;
      if (still) renderStill();
    });
    ro.observe(mount);

    // Only render while the stage is on screen and the tab is visible.
    const io = new IntersectionObserver(([entry]) => {
      S.inView = entry.isIntersecting;
      if (S.inView) start(); else stop();
    // Not a pixel early: the hero is one screen tall, so the stage touches the
    // viewport's bottom edge at scroll 0, and edge contact counts as in view.
    }, { rootMargin: '-2px 0px' });
    io.observe(mount);
    const onVisibility = () => { if (document.hidden) stop(); else start(); };
    document.addEventListener('visibilitychange', onVisibility);

    onScreens?.(screenEls);

    stopRoom = () => {
      stop();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      mount.removeEventListener('pointerdown', onSwipeStart);
      mount.removeEventListener('pointermove', onPointerMove);
      mount.removeEventListener('pointerleave', onPointerLeave);
      mount.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('desk:wall-release', release);
      window.removeEventListener('desk:pick', onPickEvent);
      mount.style.cursor = '';
      cssEl?.removeEventListener('scroll', onCssScroll);
      delete mount.dataset.ready;

      clearTimeout(modelsTimer);
      clearTimeout(readyTimer);
      clearInterval(dayTimer);
      clearInterval(winTimer);
      modelEnv?.dispose();
    };
    };
    build().catch((e) => {
      if (S.disposed) return;
      console.warn(e);
      onFail?.(); // the flat layout: its cleanup is the one below
    });

    return () => {
      S.disposed = true;
      stopRoom();
      onScreens?.(null);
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
      if (cssEl && mount.contains(cssEl)) mount.removeChild(cssEl);
    };
  }, [mode, frameRef, onScreens, onFail]);

  return <div ref={mountRef} className="desk-mount" />;
}
