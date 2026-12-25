// Water for both worlds: the Arabian Sea off Bandra and the glacial lake.
// A mirror (three's Reflector) renders what stands above the water; this
// shader breaks it up with moving waves. The waves run mostly across the view,
// so a light's reflection stretches into a long column, as on a real sea, and
// every facet facing the sun (or the moon) between it and the eye glitters.

import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { rng, breathe } from './kit';

/** A tileable wave normal map, made once: wave trains with whole-number wave counts. `size` is a power of two. */
async function waveNormals(size = 256, seed = 5) {
  const r = rng(seed);
  const waves = [];
  for (let i = 0; i < 22; i++) {
    const kx = Math.round((r() - 0.5) * 9);
    const ky = Math.max(1, Math.round(1 + r() * 11)) * (r() < 0.5 ? -1 : 1);
    const k = Math.hypot(kx, ky);
    const amp = 1 / Math.pow(k, 1.25), ph = r() * Math.PI * 2;
    // Whole-number wave counts repeat every `size` steps: one table per wave.
    const cos = Float32Array.from({ length: size }, (_, n) => Math.cos((Math.PI * 2 * n) / size + ph) * amp * Math.PI * 2);
    waves.push({ kx, ky, cos });
  }
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    await breathe();
    for (let x = 0; x < size; x++) {
      let du = 0, dv = 0;
      for (const w of waves) {
        const c = w.cos[(w.kx * x + w.ky * y) & (size - 1)];
        du += c * w.kx; dv += c * w.ky;
      }
      const s = 0.018;
      const nx = -du * s, nz = -dv * s, ny = 1;
      const l = Math.hypot(nx, ny, nz);
      const i = (y * size + x) * 4;
      data[i] = (nx / l * 0.5 + 0.5) * 255;
      data[i + 1] = (nz / l * 0.5 + 0.5) * 255;
      data[i + 2] = (ny / l * 0.5 + 0.5) * 255;
      data[i + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

const WaterShader = {
  name: 'HeroWater',
  uniforms: {
    color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
    tNormal: { value: null }, uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color(0) },
    uMoonDir: { value: new THREE.Vector3(0, -1, 0) }, uMoonColor: { value: new THREE.Color(0) },
    uDeep: { value: new THREE.Color() }, uFogColor: { value: new THREE.Color() },
    uFogDensity: { value: 0.0018 }, uRough: { value: 1 }, uDistort: { value: 0.035 }, uScale: { value: 1 },
    uOpacity: { value: 1 }, uScan: { value: 0 }, uScanPos: { value: 0 }, uScanColor: { value: new THREE.Color('#5CC8C4') },
    uSpeed: { value: 1 }, uBlur: { value: 0.006 }, uClear: { value: 0 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv; varying vec3 vWorld;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vec4 w = modelMatrix * vec4(position, 1.0);
      vWorld = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse, tNormal;
    uniform vec3 uSunDir, uSunColor, uMoonDir, uMoonColor, uDeep, uFogColor, uScanColor;
    uniform float uTime, uRough, uDistort, uFogDensity, uOpacity, uScale, uScan, uScanPos, uSpeed, uBlur, uClear;
    varying vec4 vUv; varying vec3 vWorld;
    vec3 N3(vec2 p) { vec3 n = texture2D(tNormal, p).rgb * 2.0 - 1.0; return vec3(n.r, n.b, n.g); }
    // The same map turned a little, so the layers never line up into a grid.
    vec3 Nr(vec2 p, float a) { float c = cos(a), s = sin(a); vec3 n = N3(mat2(c, s, -s, c) * p); n.xz = mat2(c, -s, s, c) * n.xz; return n; }
    void main() {
      vec3 toCam = cameraPosition - vWorld;
      float dist = length(toCam);
      vec3 V = toCam / dist;
      vec2 p = vWorld.xz * uScale;
      float t = uTime * uSpeed;
      // Each finer layer rides on the swell below it, so the ripples never
      // line up into a grid, and the wind roughens the sea in patches.
      vec3 n = N3(p * 0.055 + vec2(0.011, 0.019) * t);
      n += Nr(p * 0.16 + n.xz * 0.45 + vec2(-0.016, 0.012) * t, 0.31) * 0.7;
      n += Nr(p * 0.5 + n.xz * 0.3 + vec2(0.021, -0.029) * t, -0.43) * 0.4;
      float patchy = 0.8 + (texture2D(tNormal, p * 0.009 + vec2(0.001, 0.0007) * t).r - 0.5) * 2.4;
      // Far water calms toward a mirror (and hides the tiling).
      float detail = uRough * patchy * mix(0.22, 1.0, exp(-dist * 0.007));
      vec3 N = normalize(vec3(n.x * detail, 1.0, n.z * detail));
      float ndv = max(dot(N, V), 0.0);
      float F = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
      // The mirror, broken by the waves and smeared up and down: each light
      // becomes a column, as on a real sea.
      // A little sideways too, so thin bright lines (cables) break into
      // shimmer rather than a chequer.
      vec2 suv = vUv.xy / vUv.w + vec2(N.x * 0.18, N.z) * uDistort;
      float sp = uBlur * (0.35 + detail), sx = sp * 0.35;
      vec3 refl = (texture2D(tDiffuse, suv + vec2(sx, 0.0)).rgb + texture2D(tDiffuse, suv - vec2(sx, 0.0)).rgb) * 0.17
        + (texture2D(tDiffuse, suv + vec2(0.0, sp)).rgb + texture2D(tDiffuse, suv - vec2(0.0, sp)).rgb) * 0.22
        + (texture2D(tDiffuse, suv + vec2(0.0, sp * 2.3)).rgb + texture2D(tDiffuse, suv - vec2(0.0, sp * 2.3)).rgb) * 0.11;
      vec3 body = uDeep * (0.55 + 0.45 * ndv);
      vec3 col = mix(body, refl, clamp(F * 1.15, 0.0, 1.0) * (1.0 - uClear));
      // Glitter: each facet that bounces the sun, or the moon, into the eye.
      float hs = max(dot(N, normalize(uSunDir + V)), 0.0);
      // A low sun also lays a broad road of light across the water to the eye.
      float lowSun = 1.0 - smoothstep(0.05, 0.3, uSunDir.y);
      col += uSunColor * (pow(hs, 1400.0) * 90.0 + pow(hs, 120.0) * 0.7 + (pow(hs, 18.0) * 0.5 + pow(hs, 300.0) * 6.0) * lowSun);
      float hm = max(dot(N, normalize(uMoonDir + V)), 0.0);
      col += uMoonColor * (pow(hm, 1600.0) * 26.0 + pow(hm, 220.0) * 0.5);
      // The satellite's radar pass: a moving front that leaves a mapped grid.
      if (uScan > 0.0) {
        float front = smoothstep(4.0, 0.0, abs(vWorld.x - uScanPos));
        vec2 g = abs(fract(vWorld.xz * 0.25) - 0.5);
        float grid = smoothstep(0.47, 0.5, max(g.x, g.y)) * step(uScanPos, vWorld.x);
        col += uScanColor * (front * 1.6 + grid * 0.35) * uScan * exp(-dist * 0.004);
      }
      float fog = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
      col = mix(col, uFogColor, fog);
      gl_FragColor = vec4(col, uOpacity);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

let normals;
export async function createWater({ size = 8000, resolution = 0.5, samples = 0, width = 1024, height = 640 } = {}) {
  normals ??= waveNormals();
  const mirror = new Reflector(new THREE.PlaneGeometry(size, size), {
    shader: WaterShader,
    textureWidth: Math.round(width * resolution),
    textureHeight: Math.round(height * resolution),
    clipBias: 0.002,
    multisample: samples,
  });
  mirror.rotation.x = -Math.PI / 2;
  const u = mirror.material.uniforms;
  u.tNormal.value = await normals;
  return {
    mesh: mirror,
    uniforms: u,
    resize(w, h) { mirror.getRenderTarget().setSize(Math.round(w * resolution), Math.round(h * resolution)); },
  };
}
