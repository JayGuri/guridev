// The sky over the hero: its colours for the sun's real altitude, the stars,
// the moon in its real phase, and clouds for the real cloud cover. Both worlds
// (Mumbai and the glacial lake) use it.

import * as THREE from 'three';
import { breathe } from './kit';

const C = (hex) => new THREE.Color(hex);

// The light at a given sun altitude (degrees). Colours are sRGB, blended in
// linear space. Mumbai's air is hazy, so even noon has a pale horizon.
//        alt   zenith     horizon    glow round the sun  sunlight  sun  sky   sea
const KEYS = [
  [-18, '#04060d', '#0b1222', '#000000', '#8aa0c8', 0.0, 0.10, '#03050a'],
  [-10, '#070c1f', '#161f3a', '#1d1432', '#8aa0c8', 0.0, 0.13, '#04070d'],
  [-5, '#0f1a3b', '#3a3b60', '#8a4466', '#ff9a6a', 0.0, 0.2, '#080b14'],
  [-1.5, '#1b2c5e', '#8d5f74', '#ff6a36', '#ff8a4a', 0.15, 0.32, '#0e121b'],
  [1.5, '#28457f', '#e39a6a', '#ff7e32', '#ff9a52', 0.9, 0.45, '#16202b'],
  [6, '#3762a0', '#f0bf8c', '#ffaa5e', '#ffc58a', 1.7, 0.6, '#1a2b38'],
  [15, '#4678b8', '#d8d6c8', '#ffdcab', '#fff0d8', 2.4, 0.75, '#1d3442'],
  [45, '#3b72b8', '#c3d2dc', '#fff2da', '#ffffff', 2.9, 0.85, '#1e3848'],
].map(([alt, z, h, g, s, si, hi, w]) => ({ alt, zenith: C(z), horizon: C(h), glow: C(g), sun: C(s), sunI: si, hemiI: hi, water: C(w) }));

const smooth = (t) => t * t * (3 - 2 * t);
const _grey = new THREE.Color(), _deck = new THREE.Color(), _white = new THREE.Color('#f6f4ef');

/** The palette for a sun altitude, greyed and darkened by cloud and rain (each 0 to 1). */
export function palette(alt, cloud = 0, rain = 0) {
  let i = 0;
  while (i < KEYS.length - 2 && alt > KEYS[i + 1].alt) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const t = smooth(THREE.MathUtils.clamp((alt - a.alt) / (b.alt - a.alt), 0, 1));
  const p = {};
  for (const k of ['zenith', 'horizon', 'glow', 'sun', 'water']) p[k] = a[k].clone().lerp(b[k], t);
  p.sunI = THREE.MathUtils.lerp(a.sunI, b.sunI, t);
  p.hemiI = THREE.MathUtils.lerp(a.hemiI, b.hemiI, t);
  // Overcast: the sky goes grey at its own brightness, and the sun goes in.
  const grey = Math.min(1, cloud * 0.7 + rain * 0.55);
  for (const k of ['zenith', 'horizon', 'glow', 'water']) {
    const c = p[k], l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
    _grey.setRGB(l * 0.93, l * 0.97, l * 1.03);
    c.lerp(_grey, grey * 0.85).multiplyScalar(1 - rain * 0.3);
  }
  // An overcast night over a city is never black: the cloud deck takes the
  // streetlight from below and glows a dull warm grey.
  const deck = THREE.MathUtils.clamp((2 - alt) / 10, 0, 1) * THREE.MathUtils.clamp((cloud - 0.45) / 0.5, 0, 1);
  // Raining, the deck is lower and thicker and takes more of it: the gaps
  // between clouds glow as much as the clouds.
  if (deck > 0) {
    p.zenith.lerp(_grey.set('#17141a').lerp(_deck.set('#241d21'), rain), deck * 0.8);
    p.horizon.lerp(_grey.set('#2c2427').lerp(_deck.set('#3d3130'), rain), deck * 0.85);
  }
  p.glowAmount = 1 - grey * 0.8;
  p.sunI *= 1 - Math.min(0.85, cloud * 0.55 + rain * 0.5);
  // How dark it is: 0 in daylight, 1 once the sun is 8° down.
  p.night = THREE.MathUtils.clamp((2 - alt) / 10, 0, 1);
  // Low sun: the window for sunset colour, the belt of Venus and alpenglow.
  p.low = THREE.MathUtils.clamp(1 - Math.abs(alt - 0.5) / 7, 0, 1);
  p.fog = p.horizon.clone();
  return p;
}

// ─── The dome ────────────────────────────────────────────────────────────────
const skyVert = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz);
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww; // always on the far plane
  }`;
const skyFrag = /* glsl */ `
  uniform vec3 uZenith, uHorizon, uGlow, uSunDir, uMoonDir;
  uniform float uGlowAmount, uSunDisc, uMoonGlow, uFlash, uLow, uHaze;
  varying vec3 vDir;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    // The horizon's colour holds a narrow band; above ten degrees it is the zenith's.
    vec3 col = mix(uHorizon, uZenith, 1.0 - exp(-max(h, 0.0) * 7.0));
    // Below the horizon only the sea's far edge ever shows.
    if (h < 0.0) col = uHorizon * (1.0 + h * 1.5);
    // A haze band sitting on the sea: Mumbai's horizon is never sharp.
    col = mix(col, uHorizon * 1.08, exp(-abs(h) * 38.0) * uHaze);
    float s = max(dot(d, uSunDir), 0.0);
    vec2 sun2 = normalize(uSunDir.xz + 1e-5), d2 = normalize(d.xz + 1e-5);
    float side = 0.5 + 0.5 * dot(d2, sun2);
    // A wide warm wash, a tight halo, and a band along the horizon under the sun.
    col += uGlow * uGlowAmount * (pow(s, 9.0) * 0.38 * exp(-max(h, 0.0) * 2.5) + pow(s, 64.0) * 0.85 + exp(-abs(h) * 11.0) * pow(side, 4.0) * 0.55);
    // Opposite a low sun: the earth's shadow, and the pink belt of Venus above it.
    float anti = pow(1.0 - side, 2.0) * uLow * uGlowAmount;
    col = mix(col, col * vec3(0.72, 0.76, 0.92), anti * smoothstep(0.06, 0.0, h) * 0.6);
    col += vec3(0.42, 0.2, 0.26) * anti * smoothstep(0.02, 0.07, h) * smoothstep(0.24, 0.08, h) * 0.55;
    col += vec3(1.0, 0.93, 0.8) * smoothstep(0.99982, 0.99991, s) * uSunDisc * 6.0;
    float m = max(dot(d, uMoonDir), 0.0);
    col += vec3(0.5, 0.6, 0.85) * (pow(m, 900.0) * 0.35 + pow(m, 80.0) * 0.05) * uMoonGlow;
    // Lightning lights the deck low over the sea, not the zenith (where the
    // role line sits over the sky).
    col += vec3(0.7, 0.76, 1.0) * uFlash * (0.25 + 0.75 * exp(-max(h, 0.0) * 6.0));
    col += (hash(gl_FragCoord.xy) - 0.5) / 255.0; // no banding in the gradient
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const softDisc = /* glsl */ `
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = smoothstep(1.0, 0.0, d);
  a *= a;`;

export function createSky({ stars: starCount = 1600, haze = 1 } = {}) {
  const group = new THREE.Group();
  const uniforms = {
    uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uMoonDir: { value: new THREE.Vector3(0, -1, 0) },
    uGlowAmount: { value: 1 }, uSunDisc: { value: 1 }, uMoonGlow: { value: 0 }, uFlash: { value: 0 }, uLow: { value: 0 }, uHaze: { value: haze },
  };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(9000, 48, 24),
    new THREE.ShaderMaterial({ uniforms, vertexShader: skyVert, fragmentShader: skyFrag, side: THREE.BackSide, depthWrite: false }),
  );
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  group.add(dome);

  // Stars: a fixed picture, not a planetarium; they twinkle and thin out low down.
  const pos = new Float32Array(starCount * 3), size = new Float32Array(starCount), seed = new Float32Array(starCount);
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < starCount; i++) {
    const th = rnd() * Math.PI * 2, y = Math.pow(0.03 + rnd() * 0.97, 0.8), r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(th) * r * 8000, y * 8000, Math.sin(th) * r * 8000], i * 3);
    size[i] = 0.9 + Math.pow(rnd(), 10) * 3.4;
    seed[i] = rnd() * 100;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sg.setAttribute('size', new THREE.BufferAttribute(size, 1));
  sg.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const starU = { uOpacity: { value: 0 }, uTime: { value: 0 }, uScale: { value: 1 } };
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({
    uniforms: starU,
    vertexShader: /* glsl */ `
      attribute float size; attribute float seed; uniform float uTime, uScale; varying float vA;
      void main() {
        vA = 0.62 + 0.38 * sin(uTime * (1.3 + fract(seed) * 2.0) + seed);
        vA *= smoothstep(0.0, 0.2, normalize(position).y);
        gl_PointSize = size * uScale;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity; varying float vA;
      void main() { ${softDisc} gl_FragColor = vec4(vec3(0.9, 0.94, 1.0), a * vA * uOpacity); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  stars.renderOrder = -9;
  stars.frustumCulled = false;
  group.add(stars);

  // The moon: a lit sphere drawn on a card, so the phase and the tilt of its
  // bright side come from the real sun. Drawn about 1.6° across, three times
  // life, so it reads at this size.
  const moonU = { uLight: { value: new THREE.Vector3(1, 0, 0) }, uOpacity: { value: 1 }, uEarthshine: { value: 0.05 } };
  const moon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: moonU,
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLight; uniform float uOpacity, uEarthshine; varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r2 = dot(p, p);
        if (r2 > 1.0) discard;
        vec3 n = vec3(p, sqrt(1.0 - r2));
        float lit = smoothstep(-0.03, 0.09, dot(n, normalize(uLight)));
        float maria = noise(p * 2.3 + 3.1) * 0.6 + noise(p * 5.0) * 0.4;
        vec3 albedo = mix(vec3(1.0, 0.97, 0.9), vec3(0.6, 0.62, 0.65), smoothstep(0.45, 0.78, maria));
        vec3 col = albedo * (lit * 1.9 + uEarthshine);
        // The unlit part is only earthshine: let the sky through it, or a thin
        // crescent becomes a black disc.
        gl_FragColor = vec4(col, smoothstep(1.0, 0.92, r2) * uOpacity * mix(0.35, 1.0, lit));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false,
  }));
  moon.renderOrder = -8;
  moon.frustumCulled = false;
  group.add(moon);

  const _right = new THREE.Vector3(), _up = new THREE.Vector3(), _to = new THREE.Vector3(), _m = new THREE.Matrix4();
  const WORLD_UP = new THREE.Vector3(0, 1, 0);
  const MOON_DIST = 7000, MOON_SIZE = 2 * MOON_DIST * Math.tan(THREE.MathUtils.degToRad(0.8));

  return {
    group,
    update({ sunDir, moonDir, pal, cloud, time, camera, flash = 0, starScale = 1, moonFrac = 1 }) {
      uniforms.uZenith.value.copy(pal.zenith);
      uniforms.uHorizon.value.copy(pal.horizon);
      uniforms.uGlow.value.copy(pal.glow);
      uniforms.uSunDir.value.copy(sunDir);
      uniforms.uMoonDir.value.copy(moonDir);
      uniforms.uGlowAmount.value = pal.glowAmount;
      uniforms.uLow.value = pal.low;
      uniforms.uSunDisc.value = Math.max(0, 1 - cloud * 1.1) * THREE.MathUtils.clamp((sunDir.y + 0.01) * 40, 0, 1);
      const moonUp = THREE.MathUtils.clamp(moonDir.y * 12, 0, 1);
      uniforms.uMoonGlow.value = pal.night * moonUp * (1 - cloud * 0.8) * (0.15 + 0.85 * moonFrac);
      uniforms.uFlash.value = flash;
      group.position.copy(camera.position); // the sky never gets nearer
      starU.uOpacity.value = Math.pow(pal.night, 2) * Math.max(0, 1 - cloud * 1.25);
      starU.uTime.value = time;
      starU.uScale.value = starScale;
      // The card faces the camera; its light is the sun, in the card's own frame.
      moon.position.copy(moonDir).multiplyScalar(MOON_DIST);
      moon.scale.setScalar(MOON_SIZE);
      moon.visible = moonDir.y > -0.03;
      _to.copy(moonDir).negate();
      _right.crossVectors(WORLD_UP, _to).normalize();
      _up.crossVectors(_to, _right).normalize();
      moon.quaternion.setFromRotationMatrix(_m.makeBasis(_right, _up, _to));
      moonU.uLight.value.set(sunDir.dot(_right), sunDir.dot(_up), sunDir.dot(_to));
      // A pale ghost by day, bright at night, dimmed by cloud.
      moonU.uOpacity.value = THREE.MathUtils.lerp(0.3, 1, pal.night) * Math.max(0, 1 - cloud * 1.05) * THREE.MathUtils.clamp((moonDir.y + 0.03) * 20, 0, 1);
    },
  };
}

// ─── Clouds ────────────────────────────────────────────────────────────────
// Cards with a painted cloud on each, lit by the sky: bright tops by day, a
// gold rim with the sun behind, and orange undersides at night over the city,
// as Mumbai's clouds are.
async function cloudTexture(seed) {
  // Raw bytes, not a canvas: a canvas premultiplies alpha, which scrambles the
  // data in the colour channels where a cloud thins out and rims every edge.
  const W = 256, H = 128, data = new Uint8Array(W * H * 4);
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const grids = [4, 8, 16, 32, 64].map((n) => ({ n, v: Array.from({ length: (n + 1) * (n / 2 + 1) }, rnd) }));
  const val = ({ n, v }, x, y) => {
    const gx = x * n, gy = y * (n / 2), ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy;
    const at = (i, j) => v[Math.min(j, n / 2) * (n + 1) + Math.min(i, n)];
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    return (at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx) * (1 - sy) + (at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx) * sy;
  };
  const fAt = (u, v) => { let f = 0, amp = 0.5; for (const o of grids) { f += val(o, u, v) * amp; amp *= 0.5; } return f; };
  // A few towers of different sizes on one flat base (in card widths; the
  // card is half as tall as it is wide, and the base sits at 0.37 down).
  const BASE = 0.37;
  const heaps = [{ cx: 0.5, cy: BASE - 0.07, rx: 0.28 + rnd() * 0.08, ry: 0.12 }];
  for (let k = 0, n = 2 + Math.floor(rnd() * 3); k < n; k++) {
    const r = 0.08 + rnd() * 0.1;
    heaps.push({ cx: 0.22 + rnd() * 0.56, cy: BASE - r * (0.35 + rnd() * 0.5), rx: r, ry: r });
  }
  for (let y = 0; y < H; y++) {
    await breathe();
    for (let x = 0; x < W; x++) {
      const u = x / W, v = y / H, Y = v * 0.5;
      const f = fAt(u, v);
      // Each heap is round above and flattened below the base, with crisp
      // cauliflower edges from the noise; the base itself is ragged, not ruled.
      // (Eased in over a band: a hard switch would itself draw a ruled line.)
      const below = THREE.MathUtils.smoothstep(Y, BASE - 0.04, BASE + 0.03);
      let body = -1;
      for (const hp of heaps) {
        const dx = (u - hp.cx) / hp.rx, dy = (Y - hp.cy) / hp.ry;
        body = Math.max(body, 1 - Math.sqrt(dx * dx + dy * dy * (1 + 1.2 * below)));
      }
      const a = THREE.MathUtils.clamp((body + f * (1.05 + 0.55 * below) - (0.62 + 0.24 * below)) * 4.2, 0, 1);
      // Lit from above: a heap whose top faces up is bright, its underside dark.
      const lit = THREE.MathUtils.clamp(0.5 + (f - fAt(u, Math.max(0, v - 0.035))) * 5, 0, 1);
      const i = ((H - 1 - y) * W + x) * 4; // a data texture's first row is its bottom
      // Green: how high above the base. Blue: the light on each heap.
      data[i] = 255; data[i + 1] = Math.round(THREE.MathUtils.clamp((BASE - Y) / 0.3 + 0.1, 0, 1) * 255); data[i + 2] = Math.round(lit * 255); data[i + 3] = Math.round(a * 255);
    }
  }
  const t = new THREE.DataTexture(data, W, H);
  t.colorSpace = THREE.NoColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// Both worlds' skies share them.
let paintings;
const paint = async () => {
  const all = [];
  for (const seed of [11, 23, 37, 51, 67, 83]) all.push(await cloudTexture(seed));
  return all;
};

export async function createClouds({ max = 26, area = { x: [-2600, 2600], z: [-3600, -900], y: [140, 380] }, seed = 97 } = {}) {
  const group = new THREE.Group();
  const textures = await (paintings ??= paint());
  const geo = new THREE.PlaneGeometry(1, 0.5);
  const shared = {
    uTop: { value: new THREE.Color() }, uBase: { value: new THREE.Color() }, uRim: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3() }, uCity: { value: new THREE.Color('#b8795a') }, uCityGlow: { value: 0 }, uFlash: { value: 0 },
    uFogColor: { value: new THREE.Color() },
  };
  const items = [];
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < max; i++) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...shared, uMap: { value: textures[i % textures.length] }, uOpacity: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vWorld;
        void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; uniform vec3 uTop, uBase, uRim, uSunDir, uCity, uFogColor; uniform float uOpacity, uCityGlow, uFlash;
        varying vec2 vUv; varying vec3 vWorld;
        void main() {
          vec4 t = texture2D(uMap, vUv);
          if (t.a < 0.01) discard;
          float height = t.g, puff = t.b;
          vec3 toC = normalize(vWorld - cameraPosition);
          float sunSide = pow(max(dot(toC, uSunDir), 0.0), 6.0);
          vec3 col = mix(uBase, uTop, smoothstep(0.2, 0.9, height * 0.55 + puff * 0.6));
          // Thin edges glow only with the sun right behind them; a soft wash otherwise.
          col += uRim * pow(max(dot(toC, uSunDir), 0.0), 40.0) * (1.0 - t.a) * 2.0;
          col += uRim * sunSide * 0.3;
          col += uCity * uCityGlow * (1.0 - height) * 0.38; // lit from below by the city
          // Lightning lights the cloud low over the sea most, as the sky does.
          col += vec3(0.8, 0.85, 1.0) * uFlash * 1.3 * (0.3 + 0.7 * exp(-max(toC.y, 0.0) * 6.0));
          // Low, far clouds sink into the haze.
          float far = smoothstep(1200.0, 3600.0, length(vWorld.xz - cameraPosition.xz));
          col = mix(col, uFogColor, far * 0.55);
          gl_FragColor = vec4(col, t.a * uOpacity);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(THREE.MathUtils.lerp(area.x[0], area.x[1], rnd()), THREE.MathUtils.lerp(area.y[0], area.y[1], rnd()), THREE.MathUtils.lerp(area.z[0], area.z[1], rnd()));
    // Far clouds are seen more edge-on, so flatter: the field recedes to the horizon.
    const w = 420 + rnd() * 760, far = THREE.MathUtils.inverseLerp(area.z[1], area.z[0], m.position.z);
    m.scale.set(w, w * THREE.MathUtils.lerp(1, 0.55, far), 1);
    m.renderOrder = -7;
    group.add(m);
    items.push({ m, mat, rank: rnd(), speed: 0.6 + rnd() * 0.8 });
  }
  return {
    group, textures,
    update({ pal, sunDir, cloud, rain = 0, wind = 10, camera, flash = 0, dt = 0 }) {
      const night = pal.night;
      // Tops take the sky's light, bases the horizon's, and a rim of sun.
      // Rain cloud is a heavy deck: no sun on its tops, slate grey underneath.
      shared.uTop.value.copy(pal.zenith).lerp(pal.sun, 0.35 * (1 - night) * (1 - rain)).multiplyScalar((1.3 - night * 0.6) * (1 - rain * 0.42)).lerp(pal.horizon, 0.3);
      // In full day a heap's sunlit top is near white, not the sky's blue.
      shared.uTop.value.lerp(_white, 0.45 * (1 - night) * (1 - pal.low) * (1 - rain));
      shared.uBase.value.copy(pal.horizon).multiplyScalar((0.64 - night * 0.22) * (1 - rain * 0.4));
      shared.uRim.value.copy(pal.glow).multiplyScalar(pal.glowAmount);
      shared.uSunDir.value.copy(sunDir);
      shared.uCityGlow.value = night * 0.5 * (1 - rain * 0.45);
      shared.uFlash.value = flash;
      shared.uFogColor.value.copy(pal.horizon);
      const span = area.x[1] - area.x[0];
      for (const it of items) {
        const o = THREE.MathUtils.clamp((cloud * 1.15 - it.rank) * 4, 0, 1) * 0.94;
        it.mat.uniforms.uOpacity.value = o;
        it.m.visible = o > 0.01;
        it.m.position.x += wind * 0.18 * it.speed * dt;
        if (it.m.position.x > area.x[1]) it.m.position.x -= span;
        it.m.quaternion.copy(camera.quaternion);
      }
    },
  };
}
