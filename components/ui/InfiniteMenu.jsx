'use client';

// React Bits InfiniteMenu (JS + CSS variant, https://reactbits.dev/r/InfiniteMenu-JS-CSS).
// Local changes: refs are synced in a layout effect (React Compiler lint), the
// action button shows an expand icon, and the title is an h3. As the sphere turns
// its pictures break into dots with depth (dust.js); as it stops the dots close
// up and the pictures are back, sharp. Any tile opens with one click.

import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { gpuPace, IDLE_GAP } from '@/lib/gpu-pace';
import { DEPTH_URL, DUST_GLSL, depthCell, loadPicture, makeProgram, pictureTexture } from './dust';

import './InfiniteMenu.css';

// Where a tile is, for the picture and for its dots, so that the two line up.
const TILE_GLSL = `
uniform vec4 uTile;          // its place on the sphere, and its picture
uniform vec4 uOrientation;
uniform mat4 uProjection;
uniform float uCamera;
uniform float uRadius;
uniform float uTileRadius;
uniform float uShift;
uniform float uSolid;        // 0: all dots, 1: all picture
vec3 rotate(vec4 q, vec3 v) {
  vec3 t = 2.0 * cross(q.xyz, v);
  return v + q.w * t + cross(q.xyz, t);
}
float tileSize(vec3 center) { return uTileRadius * mix(0.5, 1.0, max(center.z, 0.0)); }
vec3 onSphere(vec3 center, vec2 corner) {
  vec3 reference = abs(center.y) > 0.999 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 tangent = normalize(cross(reference, center));
  vec3 bitangent = cross(center, tangent);
  return normalize(center * uRadius + (tangent * corner.x + bitangent * corner.y) * tileSize(center)) * uRadius;
}
vec4 toScreen(vec3 world) {
  vec4 p = uProjection * vec4(world.xy, world.z - uCamera, 1.0);
  p.y += uShift * p.w;
  return p;
}`;

const VERTEX = `#version 300 es
precision highp float;
${TILE_GLSL}
uniform vec4 uDepthCell;
uniform vec4 uSpin;
uniform sampler2D uAtlas;
uniform sampler2D uDepth;
uniform float uCells;
uniform float uInset;
uniform float uCrop;         // the photo's width over its height
uniform float uCount;
uniform float uDot;
uniform float uTime;
uniform float uLoose;
uniform float uGrayscale;
uniform float uDim;
uniform float uReveal;
uniform vec3 uTone;
out vec4 vColor;
${DUST_GLSL}
void main() {
  uint id = uint(gl_VertexID);
  vec2 uv = spot(id);
  vec3 h = dice(id + uint(uTile.w) * 7919u);
  vec3 center = normalize(rotate(uOrientation, uTile.xyz));
  float focus = smoothstep(0.93, 0.997, center.z);

  vec2 cell = vec2(mod(uTile.w, uCells), floor(uTile.w / uCells));
  float level = max(0.0, log2(1.0 / (uInset * sqrt(uCount))) - 0.5);
  vec3 color = textureLod(uAtlas, (cell + uInset * 2.0 + uv * (1.0 - 4.0 * uInset)) / uCells, level).rgb;
  // The tile is the middle of the photo, the depth sheet has all of it.
  float near = depthAt(uDepth, uDepthCell, 0.5 + (uv - 0.5) * vec2(min(1.0, 1.0 / uCrop), min(1.0, uCrop))) - 0.5;

  float size = tileSize(center);
  vec3 world = onSphere(center, vec2(uv.x, 1.0 - uv.y) * 2.0 - 1.0);
  // Near parts stand off the sphere, until the dots lie down into the picture.
  float up = 1.0 - uSolid;
  world += center * near * size * 0.34 * up;

  // Turning drags them behind, unevenly.
  float loose = 0.004 * up + uLoose * (0.03 + 0.4 * h.x * h.x * h.x);
  world += swirl(world * 1.6 + h * 0.9, uTime * 0.5) * loose;
  world -= cross(uSpin.xyz, center) * uSpin.w * h.y * h.y * 0.12;

  // And a few are always blowing away, off to the right, from where they belong.
  float fly = step(0.93, h.z);
  float life = fract(uTime * (0.07 + 0.1 * h.y) + h.x);
  float gust = fly * life * life * smoothstep(0.35, 1.0, uv.x + h.y * 0.3);
  world += (vec3(0.75, 0.1, 0.12) + swirl(world * 2.0, uTime * 0.6) * 0.3) * gust * size * 1.5;

  gl_Position = toScreen(world);

  float gray = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = mix(color, vec3(gray), uGrayscale * (1.0 - focus));
  color = mix(color, uTone, uDim * (1.0 - focus));
  float alpha = smoothstep(0.02, 0.4, center.z) * uReveal * (1.0 - gust);
  alpha *= clamp((uCount - float(id)) / (uCount * 0.15), 0.0, 1.0); // the last few fade, so the number can change unseen
  // Closing up, they swell until no gap is left; then the picture is there, and
  // of the dots only those in the wind stay, off the one in front.
  float wind = smoothstep(0.02, 0.12, gust) * focus;
  alpha *= mix(1.0, wind, smoothstep(0.75, 1.0, uSolid));
  float loosely = uDot * (0.72 + 0.5 * smoothstep(0.02, 0.6, gray)) * (0.85 + 0.3 * h.y);
  gl_PointSize = mix(loosely, uDot * 1.8, smoothstep(0.1, 0.7, uSolid) * (1.0 - wind));
  if (alpha < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // not drawn
  vColor = vec4(color * alpha, alpha);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 outColor;
void main() {
  float a = 1.0 - smoothstep(0.7, 1.0, length(gl_PointCoord * 2.0 - 1.0));
  if (a * vColor.a < 0.01) discard;
  outColor = vColor * a;
}`;

// The picture itself: a patch of the sphere, in GRID squares each way.
const GRID = 12;
const PICTURE_VERTEX = `#version 300 es
precision highp float;
${TILE_GLSL}
out vec2 vUv;
out float vFront;
void main() {
  int square = gl_VertexID / 6, k = gl_VertexID % 6;
  vec2 at = vec2(square % ${GRID}, square / ${GRID}) + vec2(k == 1 || k == 2 || k == 4, k == 2 || k == 4 || k == 5);
  vec2 corner = at / ${GRID}.0 * 2.0 - 1.0;
  vec3 center = normalize(rotate(uOrientation, uTile.xyz));
  gl_Position = toScreen(onSphere(center, corner));
  vUv = corner;
  vFront = center.z;
}`;
const PICTURE_FRAGMENT = `#version 300 es
precision highp float;
uniform highp vec4 uTile;
uniform highp float uSolid;
uniform sampler2D uAtlas;
uniform float uCells;
uniform float uInset;
uniform float uGrayscale;
uniform float uDim;
uniform float uReveal;
uniform vec3 uTone;
in vec2 vUv;
in float vFront;
out vec4 outColor;
void main() {
  const float corner = 0.05;
  vec2 q = abs(vUv) - (1.0 - corner);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner;
  float aa = max(fwidth(d), 0.0001);
  float alpha = (1.0 - smoothstep(-aa, aa, d)) * smoothstep(0.02, 0.4, vFront) * uReveal * smoothstep(0.45, 0.85, uSolid);
  vec2 cell = vec2(mod(uTile.w, uCells), floor(uTile.w / uCells));
  vec2 local = vec2(vUv.x, -vUv.y) * 0.5 + 0.5;
  vec3 color = texture(uAtlas, (cell + uInset * 2.0 + local * (1.0 - 4.0 * uInset)) / uCells).rgb;
  float focus = smoothstep(0.93, 0.997, vFront);
  color = mix(color, vec3(dot(color, vec3(0.2126, 0.7152, 0.0722))), uGrayscale * (1.0 - focus));
  color = mix(color, uTone, uDim * (1.0 - focus));
  outColor = vec4(color * alpha, alpha);
}`;

const RADIUS = 2;
const FOV = (30 * Math.PI) / 180;
const FRONT = [0, 0, 1];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normalize = v => {
  const length = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / length, v[1] / length, v[2] / length];
};
const quatMultiply = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
];
const quatAxisAngle = (axis, angle) => {
  const s = Math.sin(angle / 2);
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
};
const quatNormalize = q => {
  const length = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / length, q[1] / length, q[2] / length, q[3] / length];
};
const rotate = (q, v) => {
  const t = cross(q, v).map(value => value * 2);
  const u = cross(q, t);
  return [v[0] + q[3] * t[0] + u[0], v[1] + q[3] * t[1] + u[1], v[2] + q[3] * t[2] + u[2]];
};

const sphere = count => {
  const golden = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: count }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / count;
    const ring = Math.sqrt(1 - y * y);
    return [Math.cos(golden * i) * ring, y, Math.sin(golden * i) * ring];
  });
};

const luminance = hex => {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? value.replace(/./g, c => c + c) : value.slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return 0;
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
};

const ArrowIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const InfiniteMenu = ({
  items = [],
  count = 160,
  tileSize = 0.63,
  zoom = 1.65,
  pullBack = 1,
  inertia = 0.6,
  autoplay = 3,
  grayscale = true,
  dim = 0.5,
  intro = true,
  showInfo = true,
  renderInfo,
  theme = 'dark',
  accentColor,
  backgroundColor,
  onActiveChange,
  onItemClick,
  paused = false, // something covers it: no drifting, no moving on by itself
  handleRef, // { show(index), rect() }
  className = '',
  style
}) => {
  const rootRef = useRef(null);
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const [active, setActive] = useState(0);
  const [moving, setMoving] = useState(true);
  const [layout, setLayout] = useState('side');
  const settings = {
    count: clamp(Math.round(count), 6, 400),
    tileSize: clamp(tileSize, 0.2, 1.2),
    zoom: clamp(zoom, 0.2, 4),
    pullBack: clamp(pullBack, 0, 3),
    inertia: clamp(inertia, 0, 1),
    autoplay: Math.max(0, autoplay),
    grayscale,
    dim: clamp(dim, 0, 1),
    intro,
    paused,
    theme: theme === 'light' ? 'light' : 'dark'
  };
  const settingsRef = useRef(settings);
  const itemsRef = useRef(items);
  const callbacksRef = useRef({ onActiveChange, onItemClick });
  useLayoutEffect(() => {
    settingsRef.current = settings;
    itemsRef.current = items;
    callbacksRef.current = { onActiveChange, onItemClick };
  });

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const gl = canvas?.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!root || !canvas || !gl) return undefined;

    const made = makeProgram(gl, VERTEX, FRAGMENT);
    const picture = makeProgram(gl, PICTURE_VERTEX, PICTURE_FRAGMENT);
    if (!made || !picture) return undefined;
    const vao = gl.createVertexArray(); // empty: the dots need no data
    const pace = gpuPace(gl);

    let atlasTexture = null;
    const depthTexture = pictureTexture(gl, 1);
    loadPicture(DEPTH_URL).then((image) => {
      if (!alive) return;
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, depthTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    }, () => {}); // flat, then

    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const atlas = { canvas: document.createElement('canvas'), cells: 1, cell: 512, request: 0, queue: [], raf: 0 };
    const drag = { active: false, id: -1, x: 0, y: 0, dx: 0, dy: 0, moved: 0, start: 0 };
    const state = {
      width: 1,
      height: 1,
      tiles: [],
      assign: [],
      count: 0,
      orientation: quatNormalize([0.08, -0.3, 0, 1]),
      axis: [0, 1, 0],
      speed: settingsRef.current.intro && !reduce ? 3.2 : 0,
      camera: 0,
      target: -1,
      front: 0,
      shown: -1,
      moving: true,
      reveal: 0,
      hovered: false,
      focused: false,
      idle: 0,
      settle: 0,
      tilePx: 0,
      layout: 'side',
      shift: 0,
      started: false,
      time: 0,
      loose: 1,
      solid: 0, // how far the dots have closed up into pictures
      coarse: 1, // over 1 on a slow chip: fewer, larger dots
      slow: 0
    };
    let raf = 0;
    let last = 0;
    let visible = true;
    let alive = true;

    const layout = () => {
      const s = settingsRef.current;
      if (s.count === state.count) return;
      state.count = s.count;
      state.tiles = sphere(s.count);
      const items = Math.max(1, itemsRef.current.length);
      const usage = new Array(items).fill(0);
      state.assign = state.tiles.map(() => -1);
      state.tiles.forEach((tile, i) => {
        const near = state.tiles
          .map((other, j) => [j === i ? -2 : dot(tile, other), j])
          .sort((a, b) => b[0] - a[0])
          .slice(0, 6)
          .map(([, j]) => state.assign[j]);
        let pick = -1;
        for (let k = 0; k < items; k++) {
          const candidate = (i + k) % items;
          if (near.includes(candidate)) continue;
          if (pick < 0 || usage[candidate] < usage[pick]) pick = candidate;
        }
        if (pick < 0) pick = i % items;
        state.assign[i] = pick;
        usage[pick] += 1;
      });
      let first = -1;
      let firstZ = -2;
      state.tiles.forEach((tile, i) => {
        const z = rotate(state.orientation, tile)[2];
        if (state.assign[i] === 0 && z > firstZ) {
          firstZ = z;
          first = i;
        }
      });
      state.target = first;
    };

    // One sheet holds every picture. Each goes up alone into its own cell, one a
    // frame, and the sheet's smaller sizes are made once, when all are in (nothing
    // shows before then). Sending the whole sheet for each one froze the page.
    const loadItems = list => {
      const request = ++atlas.request;
      const total = Math.max(1, list.length);
      atlas.cells = Math.ceil(Math.sqrt(total));
      const size = (atlas.cell = clamp(Math.floor(4096 / atlas.cells), 64, 512));
      atlas.canvas.width = atlas.canvas.height = size;
      const ctx = atlas.canvas.getContext('2d');
      const side = atlas.cells * size;
      gl.deleteTexture(atlasTexture);
      atlasTexture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, atlasTexture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(side)) + 1, gl.RGBA8, side, side);
      state.count = 0;
      layout();
      let pending = list.length;
      if (!pending) state.started = true;
      const stale = () => !alive || request !== atlas.request;
      const done = () => {
        pending -= 1;
        if (pending > 0) return;
        gl.bindTexture(gl.TEXTURE_2D, atlasTexture);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        state.started = true;
        wake();
      };
      atlas.queue.length = 0;
      // An upload while the GPU is still busy starting up holds the page until it is
      // done: a fence says when, and until then the pictures wait (two seconds at most).
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const since = performance.now();
      let free = false;
      const pump = () => {
        atlas.raf = 0;
        if (stale()) return;
        free ||= gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED || performance.now() - since > 2000;
        if (!free) {
          atlas.raf = requestAnimationFrame(pump);
          return;
        }
        const next = atlas.queue.shift();
        if (!next) return;
        const [image, index] = next;
        const scale = Math.max(size / image.naturalWidth, size / image.naturalHeight);
        const width = image.naturalWidth * scale;
        const height = image.naturalHeight * scale;
        ctx.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
        gl.bindTexture(gl.TEXTURE_2D, atlasTexture);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, (index % atlas.cells) * size, Math.floor(index / atlas.cells) * size, gl.RGBA, gl.UNSIGNED_BYTE, atlas.canvas);
        done();
        if (atlas.queue.length) atlas.raf = requestAnimationFrame(pump);
      };
      list.forEach((item, index) => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.src = item?.image ?? '';
        // Decoded off the main thread before it is drawn.
        image.decode().then(
          () => {
            if (stale() || !ctx) return;
            atlas.queue.push([image, index]);
            atlas.raf ||= requestAnimationFrame(pump);
          },
          () => { if (!stale()) done(); }
        );
      });
    };

    const tileRadius = () =>
      0.5 * RADIUS * Math.sqrt((4 * Math.PI) / Math.max(1, state.count)) * settingsRef.current.tileSize;

    const restDistance = () => {
      const s = settingsRef.current;
      const aspect = state.width / state.height;
      const span = Math.tan(FOV / 2) * Math.min(1, aspect);
      return RADIUS + tileRadius() / (0.46 * s.zoom * span);
    };

    const measure = () => {
      const rest = restDistance();
      const radius = (tileRadius() / ((rest - RADIUS) * Math.tan(FOV / 2))) * (state.height / 2);
      const rounded = Math.round(radius);
      if (rounded !== state.tilePx) {
        state.tilePx = rounded;
        root.style.setProperty('--infinite-menu-tile', `${rounded}px`);
      }
      const mode = state.width / 2 - radius < 120 ? 'stacked' : 'side';
      if (mode !== state.layout) {
        state.layout = mode;
        setLayout(mode);
      }
    };

    const nearest = () => {
      let best = 0;
      let bestZ = -2;
      for (let i = 0; i < state.tiles.length; i++) {
        const z = rotate(state.orientation, state.tiles[i])[2];
        if (z > bestZ) {
          bestZ = z;
          best = i;
        }
      }
      return best;
    };

    const neighbor = (from, direction) => {
      const origin = rotate(state.orientation, state.tiles[from]);
      let best = -1;
      let bestScore = Infinity;
      for (let i = 0; i < state.tiles.length; i++) {
        if (i === from) continue;
        const c = rotate(state.orientation, state.tiles[i]);
        if (c[2] < 0) continue;
        const dx = c[0] - origin[0];
        const dy = c[1] - origin[1];
        const length = Math.hypot(dx, dy);
        if (length < 0.0001) continue;
        const align = (dx * direction[0] + dy * direction[1]) / length;
        if (align < 0.55) continue;
        const score = length * (2.2 - align);
        if (score < bestScore) {
          bestScore = score;
          best = i;
        }
      }
      return best;
    };

    const goTo = index => {
      if (index < 0) return;
      state.target = index;
      state.speed = 0;
      state.idle = 0;
      wake();
    };

    const pick = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      const aspect = rect.width / rect.height;
      const span = Math.tan(FOV / 2);
      const x = (((clientX - rect.left) / rect.width) * 2 - 1) * aspect;
      const y = 1 - ((clientY - rect.top) / rect.height) * 2 - state.shift;
      const radius = tileRadius();
      let best = -1;
      let bestDistance = Infinity;
      for (let i = 0; i < state.tiles.length; i++) {
        const c = rotate(state.orientation, state.tiles[i]);
        if (c[2] < 0.2) continue;
        const depth = state.camera - c[2] * RADIUS;
        const sx = (c[0] * RADIUS) / (depth * span);
        const sy = (c[1] * RADIUS) / (depth * span);
        const reach = (radius * (0.5 + 0.5 * c[2])) / (depth * span);
        const distance = Math.hypot(sx - x, sy - y);
        if (distance < reach && distance < bestDistance) {
          bestDistance = distance;
          best = i;
        }
      }
      return best;
    };

    // Where a tile is in the window, as a square.
    const tileRect = index => {
      const box = canvas.getBoundingClientRect();
      const c = rotate(state.orientation, state.tiles[index]);
      const scale = state.height / 2 / ((state.camera - c[2] * RADIUS) * Math.tan(FOV / 2));
      const half = tileRadius() * (0.5 + 0.5 * Math.max(0, c[2])) * scale;
      const x = box.left + state.width / 2 + c[0] * RADIUS * scale;
      const y = box.top + (state.height / 2) * (1 - state.shift) - c[1] * RADIUS * scale;
      return { left: x - half, top: y - half, width: half * 2, height: half * 2 };
    };

    const show = item => {
      let best = -1;
      let bestZ = -2;
      state.assign.forEach((assigned, i) => {
        const z = rotate(state.orientation, state.tiles[i])[2];
        if (assigned === item && z > bestZ) { bestZ = z; best = i; }
      });
      if (best !== state.front) goTo(best);
    };

    const activate = index => {
      const list = itemsRef.current;
      if (!list.length) return;
      const itemIndex = (state.assign[index] ?? 0) % list.length;
      const item = list[itemIndex];
      const handler = callbacksRef.current.onItemClick;
      if (handler) handler(item, itemIndex, tileRect(index));
      else if (item?.link) window.open(item.link, item.link.startsWith('http') ? '_blank' : '_self', 'noopener');
    };

    const report = () => {
      const list = itemsRef.current;
      const index = list.length ? (state.assign[state.front] ?? 0) % list.length : 0;
      if (!state.moving && index !== state.shown) {
        state.shown = index;
        setActive(index);
        callbacksRef.current.onActiveChange?.(list[index], index);
      }
    };

    const frame = now => {
      raf = 0;
      if (!alive || !visible) return;
      const s = settingsRef.current;
      // Only drifting, it needs no more than about 72 frames a second.
      const calm = !state.moving && state.settle > 0.99;
      if ((last && calm && now - last < IDLE_GAP) || !pace.ready()) {
        raf = requestAnimationFrame(frame);
        return;
      }
      if (last && state.reveal === 1 && !document.hidden) {
        // A chip that cannot keep up draws fewer dots, not fewer frames.
        state.slow += ((now - last > 24 ? 1 : 0) - state.slow) * 0.03;
        if (state.slow > 0.6 && state.coarse < 2.2) { state.coarse *= 1.25; state.slow = 0; }
      }
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      layout();
      if (state.started) state.reveal = Math.min(1, state.reveal + dt / (reduce ? 0.01 : 0.7));
      if (!reduce) state.time += dt;
      const shaken = reduce ? 0 : Math.max(clamp(state.speed / 3, 0, 1), state.moving ? 0.12 : 0, state.started ? 0 : 1);
      state.loose += (shaken - state.loose) * (1 - Math.exp(-dt * (shaken > state.loose ? 7 : 2.2)));
      // Pictures only once the dots are nearly home; the moment it moves, dots again.
      const close = reduce || (!state.moving && state.reveal === 1 && state.loose < 0.12);
      state.solid = clamp(state.solid + (close ? dt / 0.55 : -dt / 0.16), 0, 1);
      const minSide = Math.min(state.width, state.height);

      if (drag.active) {
        if (drag.dx || drag.dy) {
          const length = Math.hypot(drag.dx, drag.dy);
          const angle = (length / minSide) * 2.6;
          const axis = normalize([drag.dy, drag.dx, 0]);
          state.orientation = quatNormalize(quatMultiply(quatAxisAngle(axis, angle), state.orientation));
          const blend = 1 - Math.exp(-dt * 30);
          state.axis = normalize(state.axis.map((value, i) => value + (axis[i] - value) * blend));
          state.speed += (angle / dt - state.speed) * blend;
          drag.dx = 0;
          drag.dy = 0;
        } else {
          state.speed *= Math.exp(-dt * 14);
        }
      } else {
        if (state.speed > 0.0005) {
          state.orientation = quatNormalize(
            quatMultiply(quatAxisAngle(state.axis, state.speed * dt), state.orientation)
          );
          state.speed *= Math.exp(-dt * (6 - 5 * s.inertia));
        } else {
          state.speed = 0;
        }
        const goal = state.target >= 0 ? state.target : nearest();
        const current = rotate(state.orientation, state.tiles[goal]);
        const angle = Math.acos(clamp(dot(current, FRONT), -1, 1));
        const pull = clamp(1 - state.speed / 1.4, 0, 1);
        if (angle > 0.0002 && pull > 0) {
          const axis = cross(current, FRONT);
          const step = angle * (1 - Math.exp(-dt * (state.target >= 0 ? 6 : 8))) * pull;
          if (Math.hypot(axis[0], axis[1], axis[2]) > 1e-6) {
            state.orientation = quatNormalize(quatMultiply(quatAxisAngle(normalize(axis), step), state.orientation));
          }
        } else if (state.target >= 0 && state.speed === 0) {
          state.target = -1;
        }
        state.front = goal;
      }

      const settledAngle = Math.acos(clamp(rotate(state.orientation, state.tiles[state.front])[2], -1, 1));
      const moving = drag.active || state.speed > 0.08 || settledAngle > 0.01;
      if (moving !== state.moving) {
        state.moving = moving;
        setMoving(moving);
      }
      state.settle += ((moving ? 0 : 1) - state.settle) * (1 - Math.exp(-dt * (moving ? 10 : 3)));
      if (!moving) report();

      const rest = restDistance();
      const pullAmount = clamp(drag.active ? 1 : state.speed / 2.2, 0, 1);
      const target = rest + s.pullBack * pullAmount * RADIUS * 1.25 + (1 - state.reveal) * RADIUS * 1.5;
      if (!state.camera) state.camera = target + RADIUS;
      state.camera += (target - state.camera) * (1 - Math.exp(-dt * 4.5));

      if (s.autoplay > 0 && !moving && !state.hovered && !state.focused && !s.paused && !reduce) {
        state.idle += dt;
        if (state.idle >= s.autoplay) {
          state.idle = 0;
          goTo(neighbor(state.front, [1, 0]));
        }
      } else {
        state.idle = 0;
      }

      measure();
      const shiftTarget = state.layout === 'stacked' ? Math.min(0.3, 72 / state.height) : 0;
      state.shift += (shiftTarget - state.shift) * (1 - Math.exp(-dt * 6));
      render();

      const busy =
        !(s.paused || reduce) ||
        moving ||
        Math.abs(target - state.camera) > 0.001 ||
        Math.abs((state.layout === 'stacked' ? Math.min(0.3, 72 / state.height) : 0) - state.shift) > 0.0005 ||
        Math.abs((moving ? 0 : 1) - state.settle) > 0.002 ||
        state.reveal < 1 ||
        state.solid < 1 ||
        !state.started;
      if (busy) raf = requestAnimationFrame(frame);
      else last = 0;
    };

    const render = () => {
      const s = settingsRef.current;
      const aspect = state.width / state.height;
      const f = 1 / Math.tan(FOV / 2);
      const near = 0.05;
      const far = 50;
      const projection = new Float32Array([
        f / aspect,
        0,
        0,
        0,
        0,
        f,
        0,
        0,
        0,
        0,
        (far + near) / (near - far),
        -1,
        0,
        0,
        (2 * far * near) / (near - far),
        0
      ]);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const tone = s.theme === 'light' ? [1, 1, 1] : [0.04, 0.035, 0.05];
      for (const { program, uniforms: u } of [picture, made]) {
        gl.useProgram(program);
        gl.uniform4fv(u.uOrientation, state.orientation);
        gl.uniformMatrix4fv(u.uProjection, false, projection);
        gl.uniform1f(u.uCamera, state.camera);
        gl.uniform1f(u.uRadius, RADIUS);
        gl.uniform1f(u.uTileRadius, tileRadius());
        gl.uniform1f(u.uShift, state.shift);
        gl.uniform1f(u.uSolid, state.solid);
        gl.uniform1i(u.uAtlas, 0);
        gl.uniform1f(u.uCells, atlas.cells);
        gl.uniform1f(u.uInset, 1 / atlas.cell);
        gl.uniform1f(u.uGrayscale, s.grayscale ? 0.55 : 0); // partial: the front photo is full colour, the rest muted, not grey
        gl.uniform1f(u.uDim, s.dim * (0.45 + 0.55 * state.settle));
        gl.uniform1f(u.uReveal, state.reveal);
        gl.uniform3fv(u.uTone, tone);
      }
      const { program, uniforms } = made; // in use from here on
      gl.uniform1i(uniforms.uDepth, 1);
      gl.uniform4f(uniforms.uSpin, state.axis[0], state.axis[1], state.axis[2], reduce ? 0 : state.speed);
      gl.uniform1f(uniforms.uTime, state.time);
      gl.uniform1f(uniforms.uLoose, state.loose);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, atlasTexture);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, depthTexture);
      gl.bindVertexArray(vao);
      const list = itemsRef.current;
      const span = Math.tan(FOV / 2);
      const dpr = canvas.width / state.width;
      state.tiles.forEach((tile, i) => {
        const c = rotate(state.orientation, tile);
        if (c[2] < 0.03) return; // on the far side
        const scale = 1 / ((state.camera - c[2] * RADIUS) * span);
        const half = tileRadius() * (0.5 + 0.5 * c[2]) * scale;
        const [x, y] = [(c[0] * RADIUS * scale) / aspect, c[1] * RADIUS * scale + state.shift];
        if (Math.abs(x) > 1 + (half * 1.6) / aspect || Math.abs(y) > 1 + half * 1.6) return;
        // As many dots as its size on screen needs, closest together in the middle.
        const side = half * state.height;
        const focus = clamp((c[2] - 0.93) / 0.067, 0, 1);
        const gap = (3.1 - 1.2 * focus) * state.coarse;
        const dots = Math.round(Math.max(60, (side * side * (0.35 + 0.65 * c[2])) / (gap * gap)));
        if (state.solid > 0.45) {
          gl.useProgram(picture.program);
          gl.uniform4f(picture.uniforms.uTile, tile[0], tile[1], tile[2], state.assign[i]);
          gl.drawArrays(gl.TRIANGLES, 0, GRID * GRID * 6);
          gl.useProgram(program);
        }
        if (reduce || (state.solid === 1 && i !== state.front)) return; // no dots left to draw
        const item = list[state.assign[i]];
        gl.uniform4f(uniforms.uTile, tile[0], tile[1], tile[2], state.assign[i]);
        gl.uniform4fv(uniforms.uDepthCell, item?.depth ?? [0, 0, 0, 0]);
        gl.uniform1f(uniforms.uCrop, item?.aspect ?? 1);
        gl.uniform1f(uniforms.uCount, dots);
        gl.uniform1f(uniforms.uDot, gap * dpr);
        gl.drawArrays(gl.POINTS, 0, dots);
      });
      gl.bindVertexArray(null);
      pace.sent();
    };

    const wake = () => {
      if (raf || !alive || !visible) return;
      raf = requestAnimationFrame(frame);
    };

    const onPointerDown = event => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      canvas.setPointerCapture?.(event.pointerId);
      drag.active = true;
      drag.id = event.pointerId;
      drag.x = event.clientX;
      drag.y = event.clientY;
      drag.dx = 0;
      drag.dy = 0;
      drag.moved = 0;
      drag.start = performance.now();
      state.target = -1;
      wake();
    };

    const onPointerMove = event => {
      if (!drag.active || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      drag.x = event.clientX;
      drag.y = event.clientY;
      drag.dx += dx;
      drag.dy += dy;
      drag.moved += Math.hypot(dx, dy);
      wake();
    };

    const onPointerUp = event => {
      if (!drag.active || event.pointerId !== drag.id) return;
      drag.active = false;
      canvas.releasePointerCapture?.(event.pointerId);
      if (drag.moved < 6 && performance.now() - drag.start < 450) {
        const index = pick(event.clientX, event.clientY);
        if (index >= 0) { goTo(index); activate(index); }
      }
      wake();
    };

    const onKeyDown = event => {
      const directions = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
      if (directions[event.key]) {
        event.preventDefault();
        goTo(neighbor(state.target >= 0 ? state.target : state.front, directions[event.key]));
      } else if (event.key === 'Enter' && event.target === root) {
        event.preventDefault();
        activate(state.front);
      }
    };

    const onEnter = event => {
      state.hovered = event.pointerType === 'mouse'; // a finger leaves no pointer behind
    };
    const onLeave = () => {
      state.hovered = false;
      wake();
    };
    const onFocusIn = () => {
      state.focused = true;
    };
    const onFocusOut = event => {
      if (root.contains(event.relatedTarget)) return;
      state.focused = false;
      wake();
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      state.width = Math.max(1, root.clientWidth);
      state.height = Math.max(1, root.clientHeight);
      canvas.width = Math.round(state.width * dpr);
      canvas.height = Math.round(state.height * dpr);
      render();
      wake();
    };

    engineRef.current = { loadItems, wake, show, rect: () => tileRect(state.front) };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    root.addEventListener('keydown', onKeyDown);
    root.addEventListener('pointerenter', onEnter);
    root.addEventListener('pointerleave', onLeave);
    root.addEventListener('focusin', onFocusIn);
    root.addEventListener('focusout', onFocusOut);
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(root);
    const visibility = new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      if (visible) {
        last = 0;
        wake();
      }
    });
    visibility.observe(root);
    layout();
    resize();

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(atlas.raf);
      engineRef.current = null;
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      root.removeEventListener('keydown', onKeyDown);
      root.removeEventListener('pointerenter', onEnter);
      root.removeEventListener('pointerleave', onLeave);
      root.removeEventListener('focusin', onFocusIn);
      root.removeEventListener('focusout', onFocusOut);
      resizeObserver.disconnect();
      visibility.disconnect();
      gl.deleteTexture(atlasTexture);
      gl.deleteTexture(depthTexture);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(made.program);
      gl.deleteProgram(picture.program);
    };
  }, []);

  useImperativeHandle(handleRef, () => ({
    show: index => engineRef.current?.show(index),
    rect: () => engineRef.current?.rect() ?? null
  }), []);

  useEffect(() => {
    engineRef.current?.loadItems(items);
  }, [items]);

  useEffect(() => {
    engineRef.current?.wake();
  });

  const current = items.length ? items[active % items.length] : null;
  const ink = settings.theme === 'light' ? '#120f17' : '#ffffff';
  const accent = accentColor || ink;
  const onAccent = luminance(accent) > 0.5 ? '#120f17' : '#ffffff';
  const hasAction = Boolean(current?.link || onItemClick);

  const handleAction = event => {
    if (!current) return;
    if (onItemClick) {
      onItemClick(current, active % items.length, engineRef.current?.rect());
      if (!current.link) event.preventDefault();
    }
  };

  return (
    <div
      ref={rootRef}
      className={`infinite-menu${className ? ` ${className}` : ''}`}
      tabIndex={0}
      role="group"
      aria-roledescription="carousel"
      aria-label={current?.title || 'Photographs'}
      style={{
        backgroundColor,
        '--infinite-menu-text': ink,
        '--infinite-menu-accent': accent,
        '--infinite-menu-on-accent': onAccent,
        '--infinite-menu-shadow':
          settings.theme === 'light' ? '0 2px 18px rgba(255, 255, 255, 0.7)' : '0 2px 18px rgba(0, 0, 0, 0.45)',
        ...style
      }}
    >
      <canvas ref={canvasRef} className="infinite-menu__canvas" />
      {showInfo &&
        current &&
        (renderInfo ? (
          <div className="infinite-menu__custom">{renderInfo(current, active % items.length, moving)}</div>
        ) : (
          <div className="infinite-menu__info" data-moving={moving} data-layout={layout}>
            {current.title && <h3 className="infinite-menu__title">{current.title}</h3>}
            {current.description && <p className="infinite-menu__description">{current.description}</p>}
            {hasAction &&
              (current.link ? (
                <a
                  className="infinite-menu__action"
                  href={current.link}
                  target={current.link.startsWith('http') ? '_blank' : undefined}
                  rel={current.link.startsWith('http') ? 'noreferrer' : undefined}
                  aria-label={current.title ? `Open ${current.title}` : 'Open'}
                  onClick={handleAction}
                >
                  <ArrowIcon />
                </a>
              ) : (
                <button
                  type="button"
                  className="infinite-menu__action"
                  aria-label={current.title ? `Open ${current.title}` : 'Open'}
                  onClick={handleAction}
                >
                  <ArrowIcon />
                </button>
              ))}
          </div>
        ))}
    </div>
  );
};

export default InfiniteMenu;
