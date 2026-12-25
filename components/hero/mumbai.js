// Mumbai from the Bandra rocks, looking west over the Arabian Sea: the Sea
// Link curving out to Worli, the Worli towers, fishing boats, a radar
// satellite passing over, and, impossibly, the Himalaya on the horizon.
// 1 unit is 10 m. The camera stands at the origin, 10 m above the sea.

import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, fbm, ridged, polar, sweepBox, bearingDir, FACING, clamp01, smooth, breathe } from './kit';
import { createWater } from './sea';

export const DECK_Y = 2.1;
const NOT_REFLECTED = 1; // a layer the water's mirror does not draw
const MIRROR_ONLY = 3; // a layer only the mirror draws (2 is for picking)

// ─── Shared light points: lamps, cars, lanterns, warning lights ───────────
// Each point has a colour, a size in pixels at 100 units, and a blink period
// (0: steady). They sit in the haze less than solid things do, as lights do.
function lightPoints(count, { fogDensity }) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), size = new Float32Array(count), blink = new Float32Array(count);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  g.setAttribute('blink', new THREE.BufferAttribute(blink, 1));
  const uniforms = { uOn: { value: 0 }, uTime: { value: 0 }, uPx: { value: 1 }, uFog: fogDensity };
  const m = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec3 color; attribute float size; attribute float blink;
      uniform float uTime, uPx, uFog; varying vec3 vC; varying float vA;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float d = -mv.z;
        float on = blink > 0.0 ? step(0.82, fract(uTime / blink + position.x * 0.013)) : 1.0;
        vA = on * exp(-pow(d * uFog * 0.55, 2.0));
        vC = color;
        gl_PointSize = clamp(size * 100.0 / max(d, 1.0), 1.15, size * 2.2) * uPx * 3.0;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOn; varying vec3 vC; varying float vA;
      void main() {
        // The sprite is three cores wide: the core, and the soft halo a lens
        // sees around a light at night.
        float r = length(gl_PointCoord - 0.5) * 6.0;
        float core = smoothstep(1.0, 0.15, r);
        float a = (core * core + exp(-r * 1.3) * 0.22) * vA * uOn;
        if (a < 0.003) discard;
        gl_FragColor = vec4(vC * (1.0 + core * 1.5), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  // Rewritten as the lights move: say so, or the driver keeps rebuilding a static copy.
  Object.values(g.attributes).forEach((a) => a.setUsage(THREE.DynamicDrawUsage));
  return {
    points: pts, uniforms,
    set(i, p, c, s, b = 0) { pos.set([p.x, p.y, p.z], i * 3); col.set([c.r, c.g, c.b], i * 3); size[i] = s; blink[i] = b; },
    move(i, x, y, z) { pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; },
    commit() { g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.attributes.size.needsUpdate = true; g.attributes.blink.needsUpdate = true; },
    commitPositions() { g.attributes.position.needsUpdate = true; },
  };
}

/** A square prism from a to b, tapering from rA to rB (half widths). */
function prism(a, b, rA, rB) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(rB * Math.SQRT2, rA * Math.SQRT2, len, 4, 1);
  g.rotateY(Math.PI / 4);
  g.translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  g.translate(a.x, a.y, a.z);
  // Hard edges: each face of the concrete takes its own light.
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/** The inverted-Y pylon of the Sea Link, in its own frame: x across the deck, z along it. */
function pylonGeometry(H) {
  const k = H / 12.8;
  const foot = 1.95 * k, join = 7.3 * k;
  const parts = [
    // The legs run on up inside the mast, tapering to fit, so they merge into
    // it as one inverted Y rather than ending in caps that stick out.
    prism(new THREE.Vector3(-foot, -0.6, 0), new THREE.Vector3(-0.1 * k, join + 0.5 * k, 0), 0.3 * k, 0.2 * k),
    prism(new THREE.Vector3(foot, -0.6, 0), new THREE.Vector3(0.1 * k, join + 0.5 * k, 0), 0.3 * k, 0.2 * k),
    prism(new THREE.Vector3(0, join - 0.4 * k, 0), new THREE.Vector3(0, H, 0), 0.34 * k, 0.22 * k),
    // The beam the deck rests on.
    new THREE.BoxGeometry(foot * 1.9, 0.32, 0.9 * k).translate(0, DECK_Y - 0.5, 0).toNonIndexed(),
  ];
  return mergeGeometries(parts.map((p) => { p.deleteAttribute('uv'); return p; }));
}

// Concrete that glows warm at night where the floodlights are: brightest at
// the base, and the crown.
function floodlitConcrete(color, uniforms) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0, emissive: new THREE.Color('#ffc987'), emissiveIntensity: 1 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uFlood = uniforms.flood;
    s.uniforms.uTop = uniforms.top;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vH;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvH = (modelMatrix * vec4(transformed, 1.0)).y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH; uniform float uFlood, uTop;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // The lamps sit low and to one side, so one face of each leg takes the
        // light and the other falls into shade: the pylon reads as a solid.
        float face = 0.42 + 0.58 * clamp(dot(normal, normalize(vec3(-0.55, -0.15, 0.82))), 0.0, 1.0);
        totalEmissiveRadiance = emissive * uFlood * face * (0.16 + 0.84 * exp(-max(vH, 0.0) * 0.2) + 0.55 * smoothstep(uTop - 1.6, uTop, vH));`);
  };
  return m;
}

// Towers whose windows light up at night, a few at a time, warm and cool.
function cityMaterial(uniforms) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uNight = uniforms.night;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying float vSeed;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vec4 hw = vec4(transformed, 1.0);
        mat3 nm = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          hw = instanceMatrix * hw; nm = nm * mat3(instanceMatrix);
          vSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
        #else
          vSeed = 0.5;
        #endif
        vWP = (modelMatrix * hw).xyz; vWN = normalize(nm * objectNormal);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWP; varying vec3 vWN; varying float vSeed; uniform float uNight;
        float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (abs(vWN.y) < 0.5) {
          float along = dot(vWP.xz, vec2(-vWN.z, vWN.x));
          vec2 cell = vec2(along / 0.9, vWP.y / 0.36);
          vec2 id = floor(cell), f = fract(cell);
          float win = smoothstep(0.12, 0.22, f.x) * smoothstep(0.88, 0.78, f.x) * smoothstep(0.2, 0.3, f.y) * smoothstep(0.85, 0.75, f.y);
          float lit = step(0.74 - vSeed * 0.2, h21(id + vSeed * 91.0));
          // From across the bay a window is smaller than a pixel: light whole
          // flats instead (two windows on one floor), a few at a time, each
          // as bright as its lamps.
          vec2 cc = vec2(along / 1.8, vWP.y / 0.36), cid = floor(cc);
          float flatLit = step(0.76 - vSeed * 0.18, h21(cid + vSeed * 53.0)) * (0.3 + 0.7 * h21(cid * 2.3 + 7.0));
          vec3 wc = mix(vec3(1.0, 0.6, 0.28), vec3(0.72, 0.85, 1.0), step(0.84, h21(cid * 1.7 + 3.0)));
          float fw = max(fwidth(cell.x), fwidth(cell.y)), fc = max(fwidth(cc.x), fwidth(cc.y));
          float v = mix(win * lit, flatLit * 0.6, smoothstep(0.35, 1.0, fw));
          v = mix(v, 0.08, smoothstep(0.7, 1.6, fc));
          totalEmissiveRadiance += wc * v * uNight * 1.9;
        }`);
  };
  return m;
}

// The far mountain: no scene haze (it would vanish), its own instead, so it
// reads as a pale wall of snow beyond everything. At sunrise the sun behind
// the camera turns its face pink; at sunset it stands against the light.
function mountainMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vW; varying float vH;
      void main() {
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vH = position.y;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir, uSunColor, uSky, uHorizon, uMoonDir;
      uniform float uSunI, uMoonI, uHaze, uPeak, uLow, uGlow, uNight;
      varying vec3 vN; varying vec3 vW; varying float vH;
      float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec3 N = normalize(vN);
        float hf = clamp(vH / uPeak, 0.0, 1.0);
        float br = n2(vW.xz * 0.02) * 0.6 + n2(vW.xz * 0.07) * 0.4;
        float snow = smoothstep(0.2, 0.42, hf + (N.y - 0.55) * 0.5 + (br - 0.5) * 0.25);
        vec3 rock = vec3(0.16, 0.15, 0.15);
        vec3 alb = mix(rock, vec3(0.93, 0.95, 1.0), snow);
        float lam = max(dot(N, uSunDir), 0.0);
        vec3 col = alb * (uSunColor * lam * uSunI + uSky * (0.55 + 0.45 * N.y) * 0.9);
        col += alb * vec3(0.55, 0.65, 0.9) * max(dot(N, uMoonDir), 0.0) * uMoonI;
        // A rim along the ridges when the sun is behind the mountain.
        vec3 V = normalize(cameraPosition - vW);
        float rim = pow(1.0 - max(dot(N, V), 0.0), 4.0) * pow(max(dot(-V, uSunDir), 0.0), 3.0);
        col += uSunColor * rim * uGlow * 1.4 * snow;
        // Seen through that much air: pale, and gone at the foot.
        float air = mix(0.94, uHaze, smoothstep(0.0, 0.55, hf));
        col = mix(col, uHorizon, air);
        col += vec3(0.010, 0.013, 0.024) * snow * uNight * smoothstep(0.05, 0.5, hf);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/** A Koli fishing boat: painted hull, wheelhouse aft, a mast with a string of flags. */
function boatGeometry(paint, stripe) {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0.2); s.lineTo(-0.52, 0.02); s.quadraticCurveTo(0, -0.07, 0.5, 0.04);
  s.quadraticCurveTo(0.6, 0.14, 0.66, 0.34); s.lineTo(0.58, 0.32); s.quadraticCurveTo(0.1, 0.2, -0.5, 0.2);
  const hull = new THREE.ExtrudeGeometry(s, { depth: 0.26, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 2, curveSegments: 10 });
  hull.translate(0, 0, -0.13);
  const parts = [
    hull,
    new THREE.BoxGeometry(0.26, 0.17, 0.24).translate(-0.32, 0.3, 0).toNonIndexed(),
    new THREE.BoxGeometry(0.3, 0.025, 0.28).translate(-0.32, 0.4, 0).toNonIndexed(),
    new THREE.BoxGeometry(0.018, 0.62, 0.018).translate(0.06, 0.5, 0).toNonIndexed(),
  ];
  // Flags on a line from the masthead to the bow.
  const flags = [];
  const flagCols = ['#e3342f', '#f6b93b', '#38a169', '#f97316', '#3b82f6'];
  for (let i = 0; i < 5; i++) {
    const t = (i + 0.5) / 5, x = 0.06 + t * 0.55, y = 0.8 - t * 0.44;
    const f = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([x, y, 0, x + 0.07, y - 0.035, 0, x, y - 0.07, 0, x, y, 0, x, y - 0.07, 0, x + 0.07, y - 0.035, 0], 3));
    f.computeVertexNormals();
    f.userData.col = flagCols[i];
    flags.push(f);
  }
  const all = [...parts, ...flags].map((g) => { if (g.attributes.uv) g.deleteAttribute('uv'); return g; });
  // Paint: dark below the waterline, the boat's colour, a stripe at the gunwale.
  const cDark = new THREE.Color('#2a1714'), cPaint = new THREE.Color(paint), cStripe = new THREE.Color(stripe), cWhite = new THREE.Color('#e9e4d8');
  all.forEach((g, gi) => {
    const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const col = gi === 0 ? (y < 0.05 ? cDark : y < 0.15 ? cPaint : cStripe) : gi < 3 ? cWhite : gi === 3 ? cDark : new THREE.Color(g.userData.col);
      c.set([col.r, col.g, col.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  });
  return mergeGeometries(all);
}

/**
 * A radar satellite, built facing +z (the viewer): a gold-foil body, two solar
 * wings and the long tiled radar antenna under it. `kind` picks the surface:
 * 0 foil, 1 solar cells, 2 radar tiles, 3 plain metal.
 */
function satelliteGeometry() {
  const parts = [
    [new THREE.BoxGeometry(3.2, 3.2, 3.6), 0],
    [new THREE.BoxGeometry(29, 0.22, 0.22).translate(0, 0, -0.22), 3],
    [new THREE.BoxGeometry(11, 3.8, 0.14).translate(-8.8, 0, 0), 1],
    [new THREE.BoxGeometry(11, 3.8, 0.14).translate(8.8, 0, 0), 1],
    [new THREE.BoxGeometry(15, 1.1, 0.35).translate(0, -2.6, 0.7), 2],
    [new THREE.CylinderGeometry(1, 0.15, 0.5, 18).rotateX(Math.PI / 2).translate(0.5, 2.3, 0.9), 3],
  ].map(([g, kind]) => {
    const n = g.index ? g.toNonIndexed() : g;
    n.setAttribute('kind', new THREE.BufferAttribute(new Float32Array(n.attributes.position.count).fill(kind), 1));
    return n;
  });
  return mergeGeometries(parts);
}

/**
 * Lit by its own sun, as a satellite is: seven hundred kilometres up it is
 * still in daylight after dusk. The key light is fixed to the view, so the
 * satellite reads whichever way it turns. uHaze fades it into the sky's own
 * colour; the story clears it.
 */
function satelliteMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uHaze: { value: 0.6 }, uFog: { value: new THREE.Color() } },
    vertexShader: /* glsl */ `
      attribute float kind;
      varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying float vKind;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = mv.xyz; vUv = uv; vKind = kind;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uHaze; uniform vec3 uFog;
      varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying float vKind;
      float h21(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec3 n = normalize(vN), v = normalize(-vV);
        vec3 L = normalize(vec3(-0.45, 0.6, 0.66));
        vec3 base; float shine; vec3 tint;
        if (vKind < 0.5) {
          // Crinkled gold foil: facets that each catch the light differently.
          float c = h21(floor(vUv * 7.0));
          base = vec3(0.78, 0.56, 0.2) * (0.7 + 0.5 * c);
          shine = 14.0; tint = vec3(1.0, 0.82, 0.48);
        } else if (vKind < 1.5) {
          vec2 f = abs(fract(vUv * vec2(9.0, 3.0)) - 0.5);
          float line = step(0.43, max(f.x, f.y));
          base = mix(vec3(0.05, 0.1, 0.26) + vec3(0.03, 0.06, 0.12) * vUv.y, vec3(0.6, 0.64, 0.7), line);
          shine = 70.0; tint = vec3(0.75, 0.88, 1.0);
        } else if (vKind < 2.5) {
          vec2 f = abs(fract(vUv * vec2(14.0, 2.0)) - 0.5);
          base = mix(vec3(0.82, 0.84, 0.86), vec3(0.42, 0.45, 0.5), step(0.42, max(f.x, f.y)));
          shine = 30.0; tint = vec3(0.6);
        } else {
          base = vec3(0.7, 0.72, 0.75); shine = 40.0; tint = vec3(0.5);
        }
        float d = max(dot(n, L), 0.0);
        float s = pow(max(dot(n, normalize(L + v)), 0.0), shine);
        vec3 col = base * (0.22 + 1.05 * d) + tint * s;
        gl_FragColor = vec4(mix(col, uFog, uHaze), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

const easeOut = (t) => 1 - Math.pow(1 - t, 3);

export async function buildMumbai({ tier = 'high', width = 1280, height = 720, unstrung = false }) {
  const low = tier === 'low';
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x000000, 0.0018);
  const fogDensity = { value: 0.0018 };

  // One owner of the light: the sun by day, the moon by night (engine.js decides).
  const key = new THREE.DirectionalLight(0xffffff, 1);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x202830, 0.5);
  scene.add(key, key.target, hemi);

  // ── The sea ──
  const water = await createWater({ resolution: low ? 0.35 : 0.5, samples: low ? 0 : 2, width, height });
  scene.add(water.mesh);
  await breathe();

  // ── The Sea Link ──
  const deckPts = [[46, 95], [30, 80], [12, 76], [-2, 86], [-9, 122], [-14, 200], [-19, 320], [-23, 450], [-26, 600]]
    .map(([r, d]) => polar(r, d, DECK_Y));
  const curve = new THREE.CatmullRomCurve3(deckPts, false, 'centripetal');
  const deckLen = curve.getLength();
  // Arc-length table: a point and the side vector every half unit.
  const N_LUT = Math.ceil(deckLen / 0.5);
  const lutP = curve.getSpacedPoints(N_LUT);
  const UP = new THREE.Vector3(0, 1, 0);
  const lutS = lutP.map((_, i) => {
    const a = lutP[Math.max(0, i - 1)], b = lutP[Math.min(N_LUT, i + 1)];
    return new THREE.Vector3().subVectors(b, a).normalize().cross(UP).normalize();
  });
  const at = (s, out = new THREE.Vector3()) => {
    const f = THREE.MathUtils.clamp(s / deckLen, 0, 1) * N_LUT, i = Math.min(N_LUT - 1, Math.floor(f));
    return out.lerpVectors(lutP[i], lutP[i + 1], f - i);
  };
  const sideAt = (s) => lutS[Math.min(N_LUT, Math.round(THREE.MathUtils.clamp(s / deckLen, 0, 1) * N_LUT))];
  const arcOf = (p) => {
    let best = 0, bd = Infinity;
    lutP.forEach((q, i) => { const d = q.distanceToSquared(p); if (d < bd) { bd = d; best = i; } });
    return (best / N_LUT) * deckLen;
  };

  const concrete = { flood: { value: 0 }, top: { value: 12.8 } };
  const concreteFar = { flood: { value: 0 }, top: { value: 7.2 } };
  const deckMat = new THREE.MeshStandardMaterial({ color: '#8f9192', roughness: 0.86 });
  const deck = new THREE.Mesh(sweepBox(curve, { width: 3.4, height: 0.34, samples: 420 }), deckMat);
  scene.add(deck);
  await breathe();

  const towers = [
    { s: arcOf(deckPts[2]), H: 12.8, u: concrete, cables: [20, 19], reach: 25 },
    { s: arcOf(deckPts[5]), H: 7.2, u: concreteFar, cables: [9, 9], reach: 13 },
  ];
  const pylons = towers.map((t) => {
    const p = at(t.s), side = sideAt(t.s).clone();
    const m = new THREE.Mesh(pylonGeometry(t.H), floodlitConcrete('#bdbfbf', t.u));
    m.position.set(p.x, 0, p.z);
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, UP, new THREE.Vector3().crossVectors(side, UP)));
    scene.add(m);
    return { ...t, p, side, mesh: m };
  });
  await breathe();

  // Piers under the viaduct, every 5 units, clear of the cable-stayed spans.
  const pierS = [];
  for (let s = 4; s < deckLen; s += 5) if (pylons.every((t) => Math.abs(s - t.s) > t.reach * 0.98)) pierS.push(s);
  const piers = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 1, 0.5), deckMat, pierS.length);
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
  const X = new THREE.Vector3(1, 0, 0);
  pierS.forEach((s, i) => {
    const p = at(s), side = sideAt(s);
    _q.setFromUnitVectors(X, side);
    const h = DECK_Y - 0.34 + 1;
    _m.compose(_v.set(p.x, h / 2 - 1, p.z), _q, _s.set(1, h, 1));
    piers.setMatrixAt(i, _m);
  });
  scene.add(piers);
  await breathe();

  // Cables: a semi-fan from the upper mast to the deck's centre line, both ways.
  // `unstrung` leaves the near tower without its cables, for the stills the
  // page opens on (scripts/hero-stills.mjs): there the page strings them.
  const cableList = [], loose = [];
  pylons.forEach((t, ti) => {
    const top = t.H - 0.5, bottom = t.H * 0.66;
    t.cables.forEach((n, dirIdx) => {
      const dir = dirIdx === 0 ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const f = (i + 1) / n;
        const a = new THREE.Vector3(t.p.x, THREE.MathUtils.lerp(bottom, top, f), t.p.z);
        const b = at(t.s + dir * THREE.MathUtils.lerp(1.6, t.reach, f)).setY(DECK_Y + 0.05);
        (unstrung && ti === 0 ? loose : cableList).push({ a, b, i, tower: ti });
      }
    });
  });
  const cablePos = new Float32Array(cableList.length * 6);
  cableList.forEach((c, i) => cablePos.set([...c.a.toArray(), ...c.b.toArray()], i * 6));
  const cableGeo = new LineSegmentsGeometry().setPositions(cablePos);
  const cableColors = new Float32Array(cableList.length * 6);
  cableGeo.setColors(cableColors);
  const cableMat = new LineMaterial({ vertexColors: true, linewidth: 1.3, transparent: true, depthWrite: false, fog: true });
  const cables = new LineSegments2(cableGeo, cableMat);
  scene.add(cables);
  // Cable widths are in pixels, so a fan seen small (a phone, a wide shot)
  // would close up into a sheet of light. Thin and dim them by how many
  // pixels a unit of the fan covers, against the 1440x900 home view (fov 38.9).
  const fanC = new THREE.Vector3(pylons[0].p.x, pylons[0].H * 0.7, pylons[0].p.z);
  const FAN_REF = 450 / (0.353 * fanC.distanceTo(new THREE.Vector3(0, 1, 0)));
  // The mirror renders at half size, where hairlines fall below a pixel and
  // alias into moiré. The sea sees its own copy: the same cables (and story
  // colours), wider and fainter, on a layer only the mirror draws.
  cables.layers.set(NOT_REFLECTED);
  const cableMirrorMat = new LineMaterial({ vertexColors: true, linewidth: 2.6, transparent: true, opacity: 0.24, depthWrite: false, fog: true });
  const cablesMirror = new LineSegments2(cableGeo, cableMirrorMat);
  cablesMirror.layers.set(MIRROR_ONLY);
  scene.add(cablesMirror);
  water.mesh.camera.layers.enable(MIRROR_ONLY);
  // The near tower's 39 cables can each be lit by a story.
  const nearCables = cableList.map((c, i) => (c.tower === 0 ? i : -1)).filter((i) => i >= 0);
  const cableTint = new Array(cableList.length).fill(null);
  // Midway along a cable each side of the mast, for the story's labels.
  const midCable = (n) => { const c = cableList[nearCables[n]]; return c ? c.a.clone().lerp(c.b, 0.34) : null; };

  // ── Lights ──
  const lampStep = 1.7;
  const lampCount = Math.ceil(deckLen / lampStep) * 2;
  const carCount = low ? 36 : 80;
  const lights = lightPoints(lampCount + carCount + 80, { fogDensity });
  let li = 0;
  const sodium = new THREE.Color('#ffae5c').multiplyScalar(1.1);
  for (let s = 0; s < deckLen - 1; s += lampStep) {
    for (const side of [-1, 1]) {
      const p = at(s).addScaledVector(sideAt(s), side * 1.55).setY(DECK_Y + 0.75);
      lights.set(li++, p, sodium, 2.4);
    }
  }
  const carStart = li;
  const r = rng(4242);
  const cars = Array.from({ length: carCount }, (_, i) => ({ s: r() * deckLen, v: (6 + r() * 4) * (i % 2 ? 1 : -1), lane: i % 2 ? 0.75 : -0.75 }));
  const headlight = new THREE.Color('#fff2dc').multiplyScalar(1.3), taillight = new THREE.Color('#ff3324');
  // Toward the camera you see headlights; going away, tail lights.
  cars.forEach((c, i) => lights.set(carStart + i, at(c.s), c.v < 0 ? headlight : taillight, 1.6));
  li += carCount;
  const warn = new THREE.Color('#ff2a1a').multiplyScalar(1.6);
  pylons.forEach((t) => lights.set(li++, new THREE.Vector3(t.p.x, t.H + 0.15, t.p.z), warn, 3.2, 2.2));
  const lanternStart = li;
  li += 8;

  await breathe();

  // ── Worli and the shore ──
  const city = new THREE.Group();
  const cityU = { night: { value: 0 } };
  const bRng = rng(777);
  const blds = [];
  const place = (n, relA, relB, dA, dB, hMin, hMax, tallChance) => {
    for (let i = 0; i < n; i++) {
      const rel = THREE.MathUtils.lerp(relA, relB, bRng()), d = THREE.MathUtils.lerp(dA, dB, bRng());
      const tall = bRng() < tallChance;
      const h = tall ? THREE.MathUtils.lerp(14, 30, bRng()) : THREE.MathUtils.lerp(hMin, hMax, Math.pow(bRng(), 1.6));
      const w = tall ? 3 + bRng() * 2.5 : 2 + bRng() * 5;
      blds.push({ p: polar(rel, d), h, w, dd: w * (0.6 + bRng() * 0.8), rot: (bRng() - 0.5) * 0.5 });
    }
  };
  place(low ? 110 : 200, -15, -46, 520, 820, 2.5, 10, 0.1); // Worli and Prabhadevi, the low town behind
  place(low ? 22 : 34, -17, -36, 470, 600, 8, 14, 0.75);     // the Worli towers, on the shore
  place(low ? 20 : 40, 34, 62, 260, 520, 2, 7, 0.05);        // Bandra Reclamation, to the right
  const bMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), cityMaterial(cityU), blds.length);
  const tint = new THREE.Color();
  const lightCap = lights.points.geometry.attributes.position.count;
  blds.forEach((b, i) => {
    _q.setFromAxisAngle(UP, b.rot);
    _m.compose(b.p, _q, _s.set(b.w, b.h, b.dd));
    bMesh.setMatrixAt(i, _m);
    // Weathered concrete and paint low down; grey-blue glass on the towers.
    if (b.h > 13) tint.setHSL(0.56 + bRng() * 0.05, 0.12, 0.42 + bRng() * 0.2);
    else tint.setHSL(0.06 + bRng() * 0.07, 0.1 + bRng() * 0.12, 0.5 + bRng() * 0.28);
    bMesh.setColorAt(i, tint);
    if (b.h > 13 && li < lightCap) lights.set(li++, b.p.clone().setY(b.h + 0.3), warn, 3, 1.6 + bRng());
  });
  city.add(bMesh);
  const shore = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#3d4144', roughness: 1 }));
  shore.scale.set(900, 0.9, 260);
  shore.position.copy(polar(-30, 720)).setY(0);
  shore.rotation.y = THREE.MathUtils.degToRad(-30);
  city.add(shore);
  scene.add(city);
  scene.add(lights.points);

  await breathe();

  // ── The far mountain ──
  const mtU = {
    uSunDir: { value: new THREE.Vector3() }, uSunColor: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() },
    uMoonDir: { value: new THREE.Vector3() }, uSunI: { value: 1 }, uMoonI: { value: 0 }, uHaze: { value: 0.5 }, uPeak: { value: 380 }, uLow: { value: 0 }, uGlow: { value: 0 }, uNight: { value: 0 },
  };
  const MW = 2000, MD = 600, mx = low ? 160 : 260, mz = low ? 40 : 70;
  const mGeo = new THREE.PlaneGeometry(MW, MD, mx, mz).rotateX(-Math.PI / 2);
  const mp = mGeo.attributes.position;
  // A massif: one summit and its shoulders, each a steep pyramid, with spurs
  // running down toward the viewer and a little fine relief on top.
  const peaks = [[-500, 255, 175], [-80, 450, 240], [300, 330, 200], [690, 215, 185], [-860, 170, 190]];
  for (let i = 0; i < mp.count; i++) {
    if (i % mx === 0) await breathe();
    const x = mp.getX(i), z = mp.getZ(i);
    const wx = x + fbm(x * 0.0025, z * 0.004 + 9, 3) * 170;
    let env = 0;
    for (const [px, ph, pw] of peaks) env = Math.max(env, ph * Math.exp(-Math.pow(Math.abs(wx - px) / pw, 1.3)));
    const back = smooth(clamp01((MD / 2 - z) / MD + 0.1)); // higher toward the back
    const edge = smooth(clamp01((MW / 2 - Math.abs(x)) / 260)) * smooth(clamp01((MD / 2 - Math.abs(z)) / 90));
    const spur = ridged(wx * 0.0065 + 3.1, z * 0.0026 - 1.7, low ? 3 : 4);
    const fine = ridged(x * 0.022 + 7, z * 0.022, 2);
    mp.setY(i, Math.max(0, (env * (0.6 + 0.4 * back) * (0.76 + 0.34 * spur) + spur * 24 + fine * 7) * edge - 20));
  }
  await breathe();
  mGeo.computeVertexNormals();
  await breathe();
  const mountain = new THREE.Mesh(mGeo, mountainMaterial(mtU));
  mountain.position.copy(polar(-3.5, 4300));
  mountain.rotation.y = THREE.MathUtils.degToRad(3.5);
  scene.add(mountain);
  let top = 0, topI = 0;
  for (let i = 0; i < mp.count; i++) if (mp.getY(i) > top) { top = mp.getY(i); topI = i; }
  mountain.updateMatrixWorld();
  const summit = new THREE.Vector3(mp.getX(topI), top, mp.getZ(topI)).applyMatrix4(mountain.matrixWorld);
  mtU.uPeak.value = top;

  // ── Boats ──
  const boatSpots = [[-7, 46, '#2f6fb5', '#f4c430'], [1, 31, '#c0392b', '#f5f1e6'], [7, 40, '#1f8a70', '#f4c430'], [14, 27, '#f2a33a', '#2f6fb5'], [21, 50, '#6b3fa0', '#f5f1e6']];
  // After dark their work lamps light the paint, so a boat is still a boat.
  const boatMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide, emissive: '#ffe2b8', emissiveIntensity: 0 });
  boatMat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;');
  };
  const boats = [];
  for (const [i, [rel, d, paint, stripe]] of boatSpots.slice(0, low ? 4 : 5).entries()) {
    await breathe();
    const m = new THREE.Mesh(boatGeometry(paint, stripe), boatMat);
    const p = polar(rel, d);
    m.position.copy(p);
    m.rotation.y = (i * 1.7 + 0.4) % (Math.PI * 2);
    m.scale.setScalar(1.25);
    scene.add(m);
    boats.push({ m, base: p, ph: i * 1.9, lantern: lanternStart + i, yaw: m.rotation.y });
  }
  await breathe();
  const lantern = new THREE.Color('#ffd38a').multiplyScalar(1.3);
  boats.forEach((b) => lights.set(b.lantern, b.base, lantern, 4.2));
  lights.commit();

  // ── The satellite ──
  const satU = satelliteMaterial();
  const sat = new THREE.Mesh(satelliteGeometry(), satU);
  sat.scale.setScalar(1.4);
  satU.uniforms.uFog.value = scene.fog.color;
  sat.layers.set(NOT_REFLECTED);
  scene.add(sat);
  const satGlint = lightPoints(1, { fogDensity: { value: 0 } });
  satGlint.set(0, new THREE.Vector3(), new THREE.Color('#ffffff').multiplyScalar(1.5), 0.9);
  satGlint.commit();
  satGlint.points.layers.set(NOT_REFLECTED);
  scene.add(satGlint.points);
  const SAT_DIST = 900, SAT_PASS = 150, SAT_GAP = 30;
  const satPath = (f, out = new THREE.Vector3(), dist = SAT_DIST) => {
    const rel = THREE.MathUtils.lerp(-36, 36, f), el = 8 + Math.sin(f * Math.PI) * 13;
    return bearingDir(FACING + rel, el, out).multiplyScalar(dist);
  };

  await breathe();

  // ── Rain ──
  const RAIN = low ? 1200 : 2800;
  const rp = new Float32Array(RAIN * 6), rr = rng(99);
  for (let i = 0; i < RAIN; i++) {
    const x = (rr() - 0.5) * 70, y = rr() * 26, z = -rr() * 70 + 6;
    rp.set([x, y, z, x, y, z], i * 6);
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const tipA = new Float32Array(RAIN * 2);
  for (let i = 0; i < RAIN; i++) tipA[i * 2 + 1] = 1;
  rainGeo.setAttribute('tip', new THREE.BufferAttribute(tipA, 1));
  const rainU = { uTime: { value: 0 }, uAmount: { value: 0 }, uWind: { value: 0.25 }, uColor: { value: new THREE.Color() } };
  const rain = new THREE.LineSegments(rainGeo, new THREE.ShaderMaterial({
    uniforms: rainU,
    vertexShader: /* glsl */ `
      attribute float tip; uniform float uTime, uWind; varying float vA;
      void main() {
        vec3 p = position;
        float speed = 14.0 + fract(p.x * 7.13) * 5.0;
        p.y = mod(p.y - uTime * speed, 26.0) - 2.0;
        p.x += p.y * uWind;
        p.y += tip * 0.5; p.x += tip * 0.5 * uWind;
        vA = (1.0 - tip * 0.6) * smoothstep(-2.0, 0.0, p.y);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA *= smoothstep(70.0, 20.0, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uAmount; uniform vec3 uColor; varying float vA;
      void main() { gl_FragColor = vec4(uColor, vA * uAmount * 0.32); }`,
    transparent: true, depthWrite: false,
  }));
  rain.frustumCulled = false;
  rain.layers.set(NOT_REFLECTED);
  scene.add(rain);

  await breathe();

  // ── Story pieces ──
  // Federated learning: light leaves each boat for a model above the fleet.
  const fleetCentre = boats.reduce((a, b) => a.add(b.base), new THREE.Vector3()).divideScalar(boats.length);
  const orbPos = fleetCentre.clone().setY(5.2);
  const orb = lightPoints(1, { fogDensity });
  orb.set(0, orbPos, new THREE.Color('#7FB8F0').multiplyScalar(1.4), 10);
  orb.commit();
  scene.add(orb.points);
  const pulses = lightPoints(boats.length * 2, { fogDensity });
  pulses.uniforms.uOn.value = 1;
  pulses.points.visible = false;
  scene.add(pulses.points);
  // A thread from each boat to the model: what travels is the update, never the data.
  const threadPos = new Float32Array(boats.length * 6), threadCol = new Float32Array(boats.length * 6);
  const threadGeo = new THREE.BufferGeometry();
  threadGeo.setAttribute('position', new THREE.BufferAttribute(threadPos, 3));
  threadGeo.setAttribute('color', new THREE.BufferAttribute(threadCol, 3));
  Object.values(threadGeo.attributes).forEach((a) => a.setUsage(THREE.DynamicDrawUsage));
  const threads = new THREE.LineSegments(threadGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  threads.frustumCulled = false;
  threads.layers.set(NOT_REFLECTED);
  scene.add(threads);
  // A ring round the model that turns the dishonest update away.
  const shield = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.03, 8, 64), new THREE.MeshBasicMaterial({ color: '#ff6b5a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  shield.position.copy(orbPos);
  scene.add(shield);
  // The radar: a translucent fan from the satellite to the sea.
  // It looks to one side and maps a strip of sea at a time, so: a thin fan
  // from the satellite to a line on the water, brightest where it lands.
  // The two models' accuracy, as columns over the water: ten units is 100%.
  const SCORES = [[-0.5, 0.103, '#ff7a68'], [6.5, 0.894, '#5CC8C4']];
  const bars = SCORES.map(([dx, , color]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1, 1.5).translate(0, 0.5, 0), new THREE.ShaderMaterial({
      uniforms: { uC: { value: new THREE.Color(color) }, uA: { value: 0 }, uH: { value: 0 } },
      vertexShader: /* glsl */ `varying vec3 vP; varying vec3 vN; void main() { vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      // Lit from inside, brightest at the level it has reached, with a line at every tenth.
      fragmentShader: /* glsl */ `uniform vec3 uC; uniform float uA, uH; varying vec3 vP; varying vec3 vN;
        void main() {
          float y = vP.y * uH, face = 0.72 + 0.28 * abs(vN.z);
          float tick = smoothstep(0.06, 0.02, abs(fract(y + 0.5) - 0.5));
          float top = smoothstep(1.4, 0.0, uH - y);
          gl_FragColor = vec4(uC * (0.42 + 0.5 * vP.y + 0.55 * top) * face + tick * 0.22, uA * (0.62 + 0.33 * top));
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false,
    }));
    // The rest of the way to 100%, in outline.
    const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.5, 10, 1.5).translate(0, 5, 0)), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, fog: false }));
    m.userData.frame = frame;
    frame.position.copy(fleetCentre).add(new THREE.Vector3(dx, 0, -9)).setY(0);
    frame.visible = false;
    scene.add(frame);
    m.position.copy(fleetCentre).add(new THREE.Vector3(dx, 0, -9)).setY(0);
    m.visible = false;
    scene.add(m);
    return m;
  });
  const beamGeo = new THREE.BufferGeometry();
  beamGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3).setUsage(THREE.DynamicDrawUsage));
  beamGeo.setAttribute('k', new THREE.BufferAttribute(new Float32Array([0, 1, 1]), 1));
  const beamU = { uOpacity: { value: 0 }, uColor: { value: new THREE.Color('#5CC8C4') } };
  const beam = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({
    uniforms: beamU,
    vertexShader: /* glsl */ `attribute float k; varying float vK; void main() { vK = k; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uOpacity; uniform vec3 uColor; varying float vK; void main() { gl_FragColor = vec4(uColor * 1.5, vK * vK * uOpacity); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  }));
  beam.frustumCulled = false;
  beam.layers.set(NOT_REFLECTED);
  scene.add(beam);
  await breathe();
  // Still reachable: a route of light along the deck, Bandra to Worli. Points,
  // not a ribbon: a flat strip seen this low is thinner than a pixel.
  const ROUTE_N = low ? 90 : 150;
  const route = lightPoints(ROUTE_N, { fogDensity: { value: 0.0008 } });
  const routeP = Array.from({ length: ROUTE_N }, (_, i) => at((i / (ROUTE_N - 1)) * deckLen).setY(DECK_Y + 0.5));
  const ROUTE_C = new THREE.Color('#2EF27E');
  scene.add(route.points);

  // Cameras for each beat: where it stands, what it looks at, its lens.
  const nearTop = new THREE.Vector3(pylons[0].p.x, pylons[0].H, pylons[0].p.z);
  const nearMid = new THREE.Vector3(pylons[0].p.x, 7, pylons[0].p.z);
  const above = (x, y, z) => fleetCentre.clone().add(new THREE.Vector3(x, y, z));
  const liarBoat = boats[1].base;
  const liarDir = orbPos.clone().sub(liarBoat).setY(0).normalize();
  const quarter = (dist, y, turn = 0.63) => new THREE.Vector3(-nearMid.x, 0, -nearMid.z).normalize().applyAxisAngle(UP, turn).multiplyScalar(dist).add(nearMid).setY(y);
  const shots = {
    // Three-quarters on to the pylon, so the legs of its Y stand apart and
    // both fans open out, rather than edge-on as from the rocks.
    bridge: {
      tower: { pos: quarter(30, 2.4), target: nearMid.clone().setY(6.6), fov: 40 },
      propose: { pos: quarter(25, 6.5, 0.78), target: nearMid.clone().setY(8.6), fov: 46, then: { pos: quarter(22, 9, 0.66), over: 14 } },
      caught: { pos: quarter(33, 3, 0.3), target: nearMid.clone().setY(6.6), fov: 44, then: { pos: quarter(29, 3.4, 0.44), over: 14 } },
      cables: { pos: quarter(38, 4.2, 0.5), target: nearMid.clone().setY(6.2), fov: 44 },
      repair: { pos: quarter(42, 4.6, 0.42), target: nearMid.clone().setY(6.0), fov: 44 },
      gate: { pos: quarter(42, 4.6, 0.42), target: nearMid.clone().setY(6.0), fov: 44 },
      end: { pos: quarter(24, 1.6, 0.75), target: nearMid.clone().setY(7.4), fov: 50 },
    },
    // From above, as a drone sees the fleet: the model and its threads stand
    // against dark water, clear of the bridge's cables.
    boats: {
      fleet: { pos: above(-3, 17, 29), target: fleetCentre.clone().setY(2), fov: 44 },
      slow: { pos: above(1, 16, 28), target: above(-3, 2, 0), fov: 44 },
      // Behind the dishonest boat, looking up its thread to the ring.
      liar: { pos: liarBoat.clone().addScaledVector(liarDir, -14).setY(10), target: liarBoat.clone().lerp(orbPos, 0.5).setY(2.6), fov: 40 },
      score: { pos: above(0, 9, 27), target: above(0, 4.4, -9), fov: 40, then: { pos: above(2.5, 10, 25), over: 14 } },
      end: { pos: above(0, 22, 36), target: fleetCentre.clone().setY(2), fov: 46 },
    },
    satellite: {
      sat: { pos: new THREE.Vector3(0, 1.2, 0), target: 'satellite', fov: 5.6 },
      sweep: { pos: new THREE.Vector3(0, 8, 6), target: polar(0, 120, 0), fov: 46 },
      forecast: { pos: new THREE.Vector3(-4, 3, 6), target: polar(3, 120, 9), fov: 48, then: { pos: new THREE.Vector3(3, 3.6, 2), over: 14 } },
      roads: { pos: new THREE.Vector3(-6, 14, 10), target: polar(-6, 180, 0), fov: 42 },
      // Wide again: the satellite overhead, the city and its open roads below.
      end: { pos: new THREE.Vector3(0, 2.2, 2), target: bearingDir(FACING + 6, 9, new THREE.Vector3()).multiplyScalar(300).add(new THREE.Vector3(0, 2.2, 2)), fov: 36 },
    },
  };

  // ── Per frame ──
  const state = { satF: 0.25, satHold: false, satPos: new THREE.Vector3(), satT: 0.25 * SAT_PASS, satDist: SAT_DIST, rain: 0, rainTo: 0 };
  const _p = new THREE.Vector3(), _c = new THREE.Color(), _z = new THREE.Color(), _far = new THREE.Color(), _n = new THREE.Color('#f3ecdc').multiplyScalar(1.15);
  const tintCables = (lightsOn, pal) => {
    // Lit by the sun by day (bright against the sky), by their own lamps at night.
    _c.copy(pal.sun).multiplyScalar(0.55 * Math.min(1, pal.sunI)).add(_z.copy(pal.zenith).multiplyScalar(0.6));
    _c.lerp(_n, lightsOn);
    // The Worli tower's fan is two kilometres off and seen edge on: its cables
    // are a haze of lines there, not a lit sail.
    _far.copy(_c).lerp(pal.horizon, 0.5 + 0.42 * lightsOn);
    cableList.forEach((cb, i) => {
      const c = cableTint[i] ?? (cb.tower ? _far : _c);
      cableColors.set([c.r, c.g, c.b, c.r, c.g, c.b], i * 6);
    });
    const attr = cableGeo.attributes.instanceColorStart;
    attr.data.setUsage(THREE.DynamicDrawUsage);
    attr.data.array.set(cableColors);
    attr.data.needsUpdate = true;
  };

  function update(st) {
    const { pal, sunDir, lightDir, lightColor, lightI, lightsOn, time, dt, cloud, rain: rainAmt, flash, fog, tide, camera, px, wind } = st;
    key.position.copy(lightDir).multiplyScalar(500);
    key.color.copy(lightColor);
    key.intensity = lightI;
    hemi.color.copy(pal.zenith).lerp(pal.horizon, 0.4);
    hemi.groundColor.copy(pal.water).lerp(pal.horizon, 0.45);
    hemi.intensity = pal.hemiI * (1.5 + flash * 3);
    scene.fog.color.copy(pal.fog);
    scene.fog.density = fog;
    fogDensity.value = fog;

    const u = water.uniforms;
    u.uTime.value = time;
    u.uSunDir.value.copy(sunDir);
    u.uSunColor.value.copy(pal.sun).multiplyScalar(Math.max(0, pal.sunI) * clamp01(sunDir.y * 20) * (1 - cloud * 0.85));
    u.uMoonDir.value.copy(st.moonDir);
    u.uMoonColor.value.setRGB(0.6, 0.68, 0.85).multiplyScalar(st.moonLight);
    u.uDeep.value.copy(pal.water);
    u.uFogColor.value.copy(pal.fog);
    u.uFogDensity.value = fog;
    u.uRough.value = 0.85 + rainAmt * 0.6 + Math.min(1, (st.waves ?? 0.6) / 1.5) * 0.35;
    water.mesh.position.y = tide;

    concrete.flood.value = lightsOn * 1.1;
    concreteFar.flood.value = lightsOn * 0.5;
    cityU.night.value = lightsOn;
    boatMat.emissiveIntensity = lightsOn * 0.3;
    lights.uniforms.uOn.value = lightsOn;
    lights.uniforms.uTime.value = time;
    lights.uniforms.uPx.value = px;
    tintCables(lightsOn, pal);
    const ppu = cableMat.resolution.y / 2 / (camera.position.distanceTo(fanC) * Math.tan((camera.fov * Math.PI) / 360));
    const vis = THREE.MathUtils.clamp((ppu / FAN_REF) ** 1.5, 0.25, 1);
    cableMat.linewidth = 0.8 + 0.5 * vis;
    cableMat.opacity = 0.3 + 0.7 * vis;
    cableMirrorMat.opacity = 0.24 * cableMat.opacity;

    for (let i = 0; i < cars.length; i++) {
      const c = cars[i];
      c.s = (c.s + c.v * dt + deckLen) % deckLen;
      at(c.s, _p).addScaledVector(sideAt(c.s), c.lane).setY(DECK_Y + 0.2);
      lights.move(carStart + i, _p.x, _p.y, _p.z);
    }
    // Boats ride the swell; their lanterns go with them.
    boats.forEach((b) => {
      const s = time * 0.9 + b.ph;
      b.m.position.set(b.base.x, tide - 0.03 + Math.sin(s) * 0.035, b.base.z);
      b.m.rotation.set(Math.sin(s * 0.6 + 1) * 0.035, b.yaw, Math.sin(s * 0.8) * 0.06);
      b.m.updateMatrixWorld();
      _p.set(0.06, 0.82, 0).applyMatrix4(b.m.matrixWorld);
      lights.move(b.lantern, _p.x, _p.y, _p.z);
    });
    lights.commitPositions();

    mtU.uSunDir.value.copy(sunDir);
    mtU.uSunColor.value.copy(pal.sun);
    mtU.uSunI.value = Math.max(0, pal.sunI) * clamp01(sunDir.y * 12 + 0.2) * 0.75;
    mtU.uSky.value.copy(pal.zenith).lerp(pal.horizon, 0.5);
    mtU.uHorizon.value.copy(pal.horizon);
    mtU.uMoonDir.value.copy(st.moonDir);
    mtU.uMoonI.value = st.moonLight * 0.9;
    mtU.uHaze.value = THREE.MathUtils.clamp(0.42 + cloud * 0.35 + rainAmt * 0.4 - pal.night * 0.12, 0.3, 0.92);
    mtU.uGlow.value = pal.low * pal.glowAmount;
    mtU.uNight.value = pal.night;

    // The satellite: a pass every three minutes, unless a story holds it.
    if (!state.satHold) {
      state.satT = (state.satT + dt) % (SAT_PASS + SAT_GAP);
      state.satDist = THREE.MathUtils.lerp(state.satDist, SAT_DIST, Math.min(1, dt * 1.5));
    }
    const f = state.satT / SAT_PASS;
    state.satF = f;
    const visibleSat = f <= 1;
    sat.visible = visibleSat;
    satPath(Math.min(f, 1), state.satPos, state.satDist).add(camera.position);
    // Face the viewer, then turn a little so the body shows its depth.
    sat.position.copy(state.satPos);
    sat.lookAt(camera.position);
    sat.rotateY(0.42);
    sat.rotateX(0.28);
    if (!state.satHold) satU.uniforms.uHaze.value = THREE.MathUtils.lerp(satU.uniforms.uHaze.value, 0.62, Math.min(1, dt * 2));
    satHit.position.copy(state.satPos);
    satHit.visible = visibleSat;
    satGlint.move(0, state.satPos.x, state.satPos.y, state.satPos.z);
    satGlint.commitPositions();
    satGlint.uniforms.uOn.value = visibleSat ? clamp01(pal.night * 1.4) : 0;
    satGlint.uniforms.uPx.value = px;

    rainU.uTime.value = time;
    state.rain = THREE.MathUtils.lerp(state.rain, state.rainTo, Math.min(1, dt * 1.2));
    rainU.uAmount.value = Math.max(rainAmt, state.rain);
    rainU.uWind.value = THREE.MathUtils.clamp((wind ?? 10) / 60, 0.05, 0.4);
    rainU.uColor.value.copy(pal.horizon).multiplyScalar(1.6).addScalar(0.08 + flash);
    rain.visible = rainU.uAmount.value > 0.01;
    rain.position.copy(camera.position).setY(0);

    orb.uniforms.uTime.value = time;
    orb.uniforms.uPx.value = px;
    pulses.uniforms.uPx.value = px;
    route.uniforms.uPx.value = px;
  }

  // ── Stories acted out in this world ──
  const GREEN = new THREE.Color('#8FD6A4').multiplyScalar(1.6), AMBER = new THREE.Color('#f5b94a').multiplyScalar(1.5), RED = new THREE.Color('#ff5a4a').multiplyScalar(1.7), SCAN = new THREE.Color('#ffffff').multiplyScalar(2);
  const BLUE = new THREE.Color('#7FB8F0'), TEAL = new THREE.Color('#5CC8C4');
  const gateSet = new Set([2, 5, 9, 13, 17, 22, 26, 31, 36].map((k) => nearCables[k]));
  const unrepaired = new Set([3, 7, 11, 16, 20, 25, 29, 34].map((k) => nearCables[k]));
  const falseFour = new Set([10, 15, 28, 35].map((k) => nearCables[k]));
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _k = new THREE.Color();
  const story = {
    reset() {
      cableTint.fill(null);
      orb.uniforms.uOn.value = 0;
      pulses.points.visible = false;
      shield.material.opacity = 0;
      threads.material.opacity = 0;
      beamU.uOpacity.value = 0;
      route.uniforms.uOn.value = 0;
      water.uniforms.uScan.value = 0;
      state.satHold = false;
      state.rainTo = 0;
      bars.forEach((m) => { m.visible = m.userData.frame.visible = false; m.material.uniforms.uA.value = 0; });
    },
    /** Act out one beat: story id, beat name, seconds into it. */
    update(id, shot, t, env) {
      if (id === 'bridge') {
        cableTint.fill(null);
        if (shot === 'propose') {
          // Nothing proven yet: a slow breath of white over the whole fan.
          _k.copy(SCAN).multiplyScalar(0.32 + 0.16 * Math.sin(t * 1.6));
          nearCables.forEach((ci) => { cableTint[ci] = _k; });
        } else if (shot === 'caught') {
          // Four passed that should not have: they show red, then are put right.
          nearCables.forEach((ci) => { cableTint[ci] = falseFour.has(ci) && t > 1.2 && t < 6 ? RED : GREEN; });
        } else if (shot === 'tower') {
          // An inspector's light runs up the fan, one cable at a time.
          cableTint[nearCables[Math.floor(t * 6) % nearCables.length]] = SCAN;
        } else if (shot === 'cables') {
          const n = Math.min(nearCables.length, Math.floor(t * 9));
          for (let i = 0; i < n; i++) cableTint[nearCables[i]] = GREEN;
        } else if (shot === 'repair') {
          const fixed = t > 2.6;
          nearCables.forEach((ci) => { cableTint[ci] = unrepaired.has(ci) && !fixed ? AMBER : GREEN; });
        } else if (shot === 'gate') {
          nearCables.forEach((ci) => { cableTint[ci] = gateSet.has(ci) && t > 0.8 ? RED : GREEN; });
        } else {
          nearCables.forEach((ci) => { cableTint[ci] = GREEN; });
        }
      } else if (id === 'boats') {
        // The scores stand up over the water, after the fleet has had its say.
        bars.forEach((m, i) => {
          const on = shot === 'score';
          const u = m.material.uniforms, frame = m.userData.frame;
          u.uA.value = THREE.MathUtils.lerp(u.uA.value, on ? 1 : 0, Math.min(1, env.dt * 4));
          frame.material.opacity = u.uA.value * 0.4;
          m.visible = frame.visible = u.uA.value > 0.01;
          m.scale.y = Math.max(0.02, SCORES[i][1] * 10 * (on ? easeOut(clamp01((t - 1.2) / 2.4)) : 1));
          u.uH.value = m.scale.y;
        });
        orb.uniforms.uOn.value = Math.min(1, t * 1.5 + 0.2);
        orb.set(0, orbPos, _k.copy(BLUE).multiplyScalar(1.4), 16 + Math.sin(t * 2.4) * 3);
        orb.commit();
        pulses.points.visible = true;
        threads.material.opacity = Math.min(0.85, t * 0.8);
        const period = 3.2;
        boats.forEach((b, i) => {
          const slowOne = shot !== 'fleet' && i === boats.length - 1;
          const liar = shot === 'liar' && i === 1;
          const lag = slowOne ? 1.6 : i * 0.25;
          const f = ((t + period * 4 - lag) % period) / period;
          const k = clamp01(f / 0.55 / (slowOne ? 1.7 : 1));
          _a.copy(b.m.position).setY(b.m.position.y + 1);
          _b.copy(_a).lerp(orbPos, smooth(k));
          _b.y += Math.sin(k * Math.PI) * 1.4;
          const gone = (liar && k > 0.84) || k >= 1 ? 0 : 1;
          _k.copy(liar ? RED : BLUE).multiplyScalar(gone * (liar ? 1 : slowOne ? 0.7 : 1.5));
          pulses.set(i, _b, _k, liar ? 6 : 4.4);
          // Its thread: dim at the boat, bright at the model; the liar's stops at the ring.
          _b.copy(orbPos).lerp(_a, liar ? 0.16 : 0);
          threadPos.set([_a.x, _a.y, _a.z, _b.x, _b.y, _b.z], i * 6);
          const tc = liar ? RED : slowOne ? AMBER : BLUE;
          threadCol.set([tc.r * 0.15, tc.g * 0.15, tc.b * 0.15, tc.r * 0.7, tc.g * 0.7, tc.b * 0.7], i * 6);
          // The new model going back down to every boat.
          const back = clamp01((f - 0.62) / 0.3);
          _b.copy(orbPos).lerp(_a, smooth(back));
          _k.copy(TEAL).multiplyScalar(back > 0 && back < 1 ? 1.3 : 0);
          pulses.set(boats.length + i, _b, _k, 1.8);
        });
        pulses.commit();
        threadGeo.attributes.position.needsUpdate = true;
        threadGeo.attributes.color.needsUpdate = true;
        shield.material.opacity = shot === 'liar' ? 0.5 + 0.5 * Math.sin(t * 5) : 0;
        shield.lookAt(env.camera.position);
      } else if (id === 'satellite') {
        state.satHold = true;
        state.rainTo = shot === 'forecast' ? 0.85 : 0;
        // Park it over the middle of the view for the story.
        // For the last word it comes in close over the bridge, the hero of the shot.
        const close = shot === 'end';
        state.satT = THREE.MathUtils.lerp(state.satT, (close ? 0.6 : 0.5) * SAT_PASS, Math.min(1, env.dt * 2));
        state.satDist = THREE.MathUtils.lerp(state.satDist, close ? 300 : SAT_DIST, Math.min(1, env.dt * 1.5));
        satU.uniforms.uHaze.value = THREE.MathUtils.lerp(satU.uniforms.uHaze.value, 0, Math.min(1, env.dt * 3));
        // The fan sweeps right to left and leaves the sea mapped behind it;
        // once the map is made it switches off and the roads take over.
        const sweeping = shot === 'sweep';
        beamU.uOpacity.value = THREE.MathUtils.lerp(beamU.uOpacity.value, sweeping ? 0.6 : 0, Math.min(1, env.dt * 3));
        const groundX = sweeping ? THREE.MathUtils.lerp(70, -120, clamp01(t / 7)) : -400;
        const sp = state.satPos;
        beamGeo.attributes.position.array.set([sp.x, sp.y, sp.z, groundX, 0.06, -150, groundX, 0.06, -70]);
        beamGeo.attributes.position.needsUpdate = true;
        water.uniforms.uScan.value = sweeping || shot === 'roads' ? 1 : 0;
        water.uniforms.uScanPos.value = groundX;
        const roads = shot === 'roads' || shot === 'end';
        route.uniforms.uOn.value = roads ? 1 : 0;
        if (roads) {
          const head = shot === 'roads' ? clamp01(t / 4) : 1;
          for (let i = 0; i < ROUTE_N; i++) {
            const f = i / (ROUTE_N - 1), lead = clamp01(1 - (head - f) / 0.05);
            _k.copy(ROUTE_C).multiplyScalar(f <= head ? 0.6 + 0.8 * lead : 0);
            route.set(i, routeP[i], _k, f <= head ? 13 + 9 * lead : 1);
          }
          route.commit();
        }
      }
    },
  };

  // Invisible shapes to hit with the pointer, on a layer the camera never draws.
  const PICK = 2;
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const pickers = [];
  const hit = (id, geo, pos, quat) => {
    const m = new THREE.Mesh(geo, hitMat);
    m.position.copy(pos);
    if (quat) m.quaternion.copy(quat);
    m.layers.set(PICK);
    m.userData.id = id;
    scene.add(m);
    pickers.push(m);
    return m;
  };
  hit('lake', new THREE.BoxGeometry(1500, 1, 60).translate(0, 0.5, 0).scale(1, top * 0.9, 1), mountain.position, mountain.quaternion);
  hit('bridge', new THREE.BoxGeometry(7, 14, 7).translate(0, 7, 0), pylons[0].mesh.position, pylons[0].mesh.quaternion);
  hit('bridge', new THREE.BoxGeometry(4, 9, 52).translate(0, 7.4, 0), pylons[0].mesh.position, pylons[0].mesh.quaternion);
  boats.forEach((b) => hit('boats', new THREE.SphereGeometry(1.5, 8, 6), b.base));
  const satHit = hit('satellite', new THREE.SphereGeometry(42, 8, 6), new THREE.Vector3());

  const boatAnchor = fleetCentre.clone().setY(1.4);
  const anchors = {
    lake: () => summit,
    bridge: () => nearTop,
    boats: () => boatAnchor,
    satellite: () => (state.satF <= 1 ? state.satPos : null),
  };

  // What the stories' labels point at (content.js, beats' `labels`).
  const boatTop = (i) => () => _a.copy(boats[i].m.position).setY(1.5);
  const midL = midCable(16), midR = midCable(35);
  const points = {
    top: () => nearTop, cableL: () => midL, cableR: () => midR,
    model: () => orbPos, boat: boatTop(0), liar: boatTop(1), slow: boatTop(boats.length - 1),
    barOff: () => _a.copy(bars[0].position).setY(bars[0].scale.y), barOn: () => _a.copy(bars[1].position).setY(bars[1].scale.y),
    antenna: () => _a.set(4, -2.6, 0.9).applyMatrix4(sat.matrixWorld),
    swath: () => _a.set(Math.max(-60, water.uniforms.uScanPos.value + 14), 0, -110),
    route: () => routeP[Math.floor(ROUTE_N * 0.42)],
  };

  return {
    scene, water, update, story, shots, anchors, points, summit, pickers, PICK, loose,
    satellite: () => state.satPos,
    /** CSS size and pixel ratio: the mirror renders in device pixels, line widths are in CSS pixels. */
    resize(w, h, dpr) { water.resize(w * dpr, h * dpr); cableMat.resolution.set(w, h); cableMirrorMat.resolution.set(w, h); },
  };
}
