// The glacial lake: a Himalayan valley with a glacier at its head, a milky
// turquoise lake, and the moraine that holds it back. On the lake rides the
// IIT Bombay buoy, its probes hanging at depth; on the moraine stands the
// receiver. Every 15 seconds a LoRa packet arcs from one to the other.
// Built the first time someone clicks the mountain. 1 unit is 10 m.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm, ridged, clamp01, smooth, glowTexture, rng } from './kit';
import { createWater } from './sea';

export const BUOY = new THREE.Vector3(6, 0, -20);
const DAM_Z = 62;

/** Ground height: a broad glacial valley, the lake's basin, the moraine dam. */
function ground(x, z) {
  const halfW = THREE.MathUtils.lerp(110, 85, clamp01((-z - 40) / 600));
  const u = Math.abs(x) / halfW;
  // A broad floor; walls of moraine and rock rising to shoulders a kilometre up,
  // with ridges and peaks along their tops.
  const wall = smooth(clamp01((u - 0.45) / 1.7));
  const r = ridged(x * 0.0042 + 2.3, z * 0.0042 - 4.1, 6);
  let h = 2.2 + 78 * wall + 4 * u;
  h += r * 96 * smooth(clamp01((u - 0.9) / 1.4));
  h += fbm(x * 0.025, z * 0.025, 5) * (1 + 9 * wall);
  // The valley climbs toward its head, and a wall of peaks closes it.
  h += Math.max(0, -z - 150) * 0.1;
  h += smooth(clamp01((-z - 760) / 240)) * 165 * (0.5 + r);
  // The valley floor falls away below the dam.
  if (z > DAM_Z) h -= (z - DAM_Z) * 0.22;
  // The lake's basin: a bowl, deepest in the middle, its sides rising on out
  // of the water until they meet the valley floor (no cliff at the shore).
  const lx = x / 62, lz = (z + 30) / 92;
  const e = lx * lx + lz * lz;
  h = Math.min(h, e < 1 ? -6 * (1 - e) - 0.3 : (e - 1) * 16 - 0.3);
  // The moraine dam: a broken ridge across the valley, with the outlet notch.
  const near = Math.exp(-((z - DAM_Z) ** 2) / 90);
  if (near > 0.02) h = Math.max(h, near * 9 * (1 - 0.85 * Math.exp(-((x - 22) ** 2) / 30)) - 0.4 + fbm(x * 0.15, z * 0.15, 3) * 1.4 * near);
  return h;
}
/** The glacier: a tongue filling the valley floor, ending in an ice cliff at the head of the lake. */
function glacierAt(x, z) {
  const w = THREE.MathUtils.lerp(42, 72, clamp01((-z - 125) / 400));
  const across = clamp01(1 - Math.abs(x + Math.sin(z * 0.01) * 10) / w);
  const along = smooth(clamp01((-z - 116) / 5));
  return { mask: smooth(Math.min(1, across * 2.2)) * along, surface: 5.5 + (-z - 120) * 0.105 + smooth(across) * 4 };
}

function terrain(res) {
  // A grid that is finest round the lake, where the camera comes close, and
  // coarse out at the peaks.
  const g = new THREE.PlaneGeometry(2, 2, res, res).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const spread = (t) => 0.35 * t + 0.65 * t * Math.abs(t);
  const mask = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = spread(p.getX(i)) * 700, tz = p.getZ(i), z = -20 + spread(tz) * (tz < 0 ? 980 : 420);
    let h = ground(x, z);
    const gl = glacierAt(x, z);
    if (gl.mask > 0) h = Math.max(h, THREE.MathUtils.lerp(h, gl.surface, gl.mask));
    p.setXYZ(i, x, h, z);
    // What the ground is made of: x, the glacier's ice; y, the moraine.
    mask[i * 2] = gl.mask;
    mask[i * 2 + 1] = Math.exp(-((z - DAM_Z) ** 2) / 260) * clamp01(h + 1);
  }
  g.computeVertexNormals();
  g.setAttribute('mask', new THREE.BufferAttribute(mask, 2));
  g.deleteAttribute('uv');
  return g;
}

// The ground's colour is worked out per pixel from its height, slope and
// what it is: banded rock on steep faces, pale scree where the ground lies
// back, snow where it can lie, crevassed ice, a dark wet margin at the water.
function terrainMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.96, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 mask; varying vec2 vMask; varying vec3 vWP; varying vec3 vWN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvMask = mask; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vMask; varying vec3 vWP; varying vec3 vWN;
        float th(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float tn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(th(i), th(i + vec2(1, 0)), f.x), mix(th(i + vec2(0, 1)), th(i + vec2(1, 1)), f.x), f.y); }
        float tf(vec2 p) { return tn(p) * 0.5 + tn(p * 2.13) * 0.25 + tn(p * 4.37) * 0.125 + tn(p * 8.71) * 0.0625; }
        // Seen from the side a wall would smear a ground pattern into streaks: blend three projections.
        float tri(vec3 p, vec3 n, float k) { vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z;
          return tf(p.zy * k) * w.x + tf(p.xz * k) * w.y + tf(p.xy * k) * w.z; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 N = normalize(vWN);
          float h = vWP.y, steep = 1.0 - N.y;
          float n1 = tri(vWP, N, 0.045), n2 = tri(vWP + 7.0, N, 0.5), n3 = tn(vWP.xz * 2.6 + vWP.y * 1.3);
          vec3 rock = mix(vec3(0.2, 0.185, 0.17), vec3(0.34, 0.31, 0.28), n1);
          // Strata: broad bands that follow the height, bent by the coarse noise
          // only (the fine one smeared them into streaks).
          rock *= 0.82 + 0.26 * smoothstep(0.25, 0.75, tn(vec2(h * 0.32 + n1 * 2.2, n1 * 3.0)));
          vec3 scree = mix(vec3(0.4, 0.37, 0.33), vec3(0.56, 0.52, 0.47), n2) * (0.84 + 0.26 * n3);
          vec3 col = mix(rock, scree, smoothstep(0.42, 0.16, steep + (n1 - 0.5) * 0.25));
          col = mix(col, scree * vec3(1.05, 1.02, 0.98), vMask.y * 0.8);
          col *= mix(1.0, 0.5, smoothstep(1.6, 0.25, h) * smoothstep(-1.2, 0.0, h));
          float line = 62.0 + (n1 - 0.5) * 46.0;
          float snow = smoothstep(line - 9.0, line + 9.0, h) * smoothstep(0.5, 0.26, steep + (n2 - 0.5) * 0.22);
          col = mix(col, vec3(0.92, 0.94, 0.97), snow);
          vec3 ice = mix(vec3(0.6, 0.69, 0.74), vec3(0.85, 0.91, 0.95), n2);
          ice *= mix(0.6, 1.0, clamp(smoothstep(0.0, 0.08, abs(sin(vWP.z * 0.16 + n1 * 7.0 + vWP.x * 0.012))) + smoothstep(0.45, 0.7, n2), 0.0, 1.0));
          col = mix(col, ice, smoothstep(0.1, 0.7, vMask.x));
          diffuseColor.rgb = col;
        }`);
  };
  return m;
}

const colored = (g, hex) => {
  const n = g.index ? g.toNonIndexed() : g;
  if (n.attributes.uv) n.deleteAttribute('uv');
  const c = new THREE.Color(hex), a = new Float32Array(n.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) a.set([c.r, c.g, c.b], i);
  n.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return n;
};

/** The buoy, twice life so it reads: an orange float, a mast, a whip antenna, a solar panel. */
function buoyGeometry() {
  return mergeGeometries([
    colored(new THREE.CylinderGeometry(0.13, 0.11, 0.09, 28).translate(0, 0.01, 0), '#ff6a1f'),
    colored(new THREE.CylinderGeometry(0.135, 0.135, 0.018, 28).translate(0, 0.05, 0), '#f5f1e6'),
    colored(new THREE.CylinderGeometry(0.04, 0.05, 0.07, 16).translate(0, 0.09, 0), '#e8e4da'),
    colored(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 8).translate(0, 0.25, 0), '#3d4248'),
    colored(new THREE.CylinderGeometry(0.003, 0.004, 0.2, 6).translate(0.02, 0.47, 0), '#1c1f22'),
    colored(new THREE.BoxGeometry(0.13, 0.006, 0.09).rotateX(-0.5).translate(0, 0.14, 0.05), '#1d2c4c'),
    colored(new THREE.BoxGeometry(0.05, 0.035, 0.035).translate(0, 0.33, 0), '#d8d4cc'),
  ]);
}

/** The receiver on the moraine: a mast, a yagi aimed at the buoy, a panel and a box. */
function receiverGeometry() {
  const yagi = [colored(new THREE.BoxGeometry(0.008, 0.008, 0.36).translate(0, 0, 0.1), '#c9ccd0')];
  for (let i = 0; i < 6; i++) yagi.push(colored(new THREE.BoxGeometry(0.16 - i * 0.012, 0.006, 0.006).translate(0, 0, -0.04 + i * 0.055), '#c9ccd0'));
  return mergeGeometries([
    colored(new THREE.CylinderGeometry(0.012, 0.016, 0.66, 8).translate(0, 0.33, 0), '#8a9096'),
    mergeGeometries(yagi).translate(0, 0.62, 0),
    colored(new THREE.BoxGeometry(0.2, 0.012, 0.14).rotateX(-0.7).translate(0, 0.36, 0.08), '#1d2c4c'),
    colored(new THREE.BoxGeometry(0.1, 0.12, 0.06).translate(0, 0.16, -0.04), '#e6e2d8'),
    colored(new THREE.CylinderGeometry(0.16, 0.2, 0.05, 10).translate(0, 0.02, 0), '#6d6862'),
  ]);
}

export function buildLake({ tier = 'high', width = 1280, height = 720, onRejected }) {
  const low = tier === 'low';
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x000000, 0.0011);
  const key = new THREE.DirectionalLight(0xffffff, 1);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x2a2622, 0.5);
  scene.add(key, key.target, hemi);

  scene.add(new THREE.Mesh(terrain(low ? 170 : 300), terrainMaterial()));

  // Boulders: the moraine is made of them, and the shores are strewn with more.
  {
    const bg = new THREE.IcosahedronGeometry(1, 1);
    const bp = bg.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < bp.count; i++) { v.fromBufferAttribute(bp, i); v.multiplyScalar(0.75 + fbm(v.x * 1.7 + 4, v.z * 1.7 + v.y, 3) * 0.6); v.y *= 0.62; bp.setXYZ(i, v.x, v.y, v.z); }
    bg.computeVertexNormals();
    const n = low ? 140 : 320, rocks = new THREE.InstancedMesh(bg, new THREE.MeshStandardMaterial({ color: '#6e675f', roughness: 0.92, flatShading: true }), n);
    const rr = (() => { let k = 991; return () => (k = (k * 16807) % 2147483647) / 2147483647; })();
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), at = new THREE.Vector3(), tint = new THREE.Color();
    let placed = 0;
    for (let tries = 0; placed < n && tries < n * 12; tries++) {
      const onDam = rr() < 0.55;
      const x = onDam ? (rr() - 0.5) * 220 : (rr() - 0.5) * 190, z = onDam ? DAM_Z + (rr() - 0.5) * 40 : -110 + rr() * 200;
      const y = ground(x, z);
      if (y < 0.35 || glacierAt(x, z).mask > 0.05 || y > 40) continue;
      const size = 0.25 + Math.pow(rr(), 3) * 2.4;
      e.set(rr() * 0.6, rr() * Math.PI * 2, rr() * 0.6);
      m4.compose(at.set(x, y - size * 0.25, z), q.setFromEuler(e), sc.set(size * (0.8 + rr() * 0.6), size, size * (0.8 + rr() * 0.6)));
      rocks.setMatrixAt(placed, m4);
      rocks.setColorAt(placed, tint.setHSL(0.07, 0.05 + rr() * 0.06, 0.32 + rr() * 0.22));
      placed++;
    }
    rocks.count = placed;
    scene.add(rocks);
  }

  // The lake: milky turquoise from glacial flour, calm enough to hold the peaks.
  const water = createWater({ size: 200, resolution: low ? 0.35 : 0.5, samples: low ? 0 : 2, width, height });
  water.mesh.material.transparent = true;
  water.mesh.position.set(0, 0, -35);
  // Drawn before the other see-through things, so the link and the lights
  // above it are tested against it rather than painted over by it.
  water.mesh.renderOrder = -1;
  const wu = water.uniforms;
  wu.uRough.value = 0.32; wu.uDistort.value = 0.012; wu.uScale.value = 2.2; wu.uSpeed.value = 0.45; wu.uBlur.value = 0.0025;
  scene.add(water.mesh);
  const LAKE = new THREE.Color('#2f9a96');

  // The buoy and what hangs under it.
  const buoy = new THREE.Group();
  buoy.position.copy(BUOY);
  const kitMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.1 });
  buoy.add(new THREE.Mesh(buoyGeometry(), kitMat));
  buoy.add(new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 2.5, 6).translate(0, -1.27, 0), new THREE.MeshStandardMaterial({ color: '#d9dde0', roughness: 0.6 })));
  const probeMat = new THREE.MeshStandardMaterial({ color: '#e7ecef', roughness: 0.35, metalness: 0.4, emissive: new THREE.Color('#5CC8C4'), emissiveIntensity: 0 });
  const probes = [-0.55, -1.15, -1.75, -2.35].map((y) => {
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.07, 4, 10), probeMat);
    m.position.y = y;
    buoy.add(m);
    return m;
  });
  buoy.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.06, 12).translate(0, -2.55, 0), new THREE.MeshStandardMaterial({ color: '#444444', roughness: 0.8 })));
  scene.add(buoy);

  const RX = -28, RZ = DAM_Z - 2;
  const receiver = new THREE.Mesh(receiverGeometry(), kitMat);
  receiver.scale.setScalar(3.2);
  receiver.position.set(RX, ground(RX, RZ) - 0.05, RZ);
  receiver.lookAt(BUOY.x, receiver.position.y, BUOY.z);
  receiver.rotateY(Math.PI);
  scene.add(receiver);
  receiver.updateMatrixWorld();
  const rxAntenna = new THREE.Vector3(0, 0.62, 0.1).applyMatrix4(receiver.matrixWorld);
  const txAntenna = BUOY.clone().add(new THREE.Vector3(0.02, 0.57, 0));

  // Small lights: the buoy's LED, the receiver's, a packet in flight and its trail.
  const glow = (hex) => new THREE.Sprite(new THREE.SpriteMaterial({ color: new THREE.Color(hex), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, map: glowTexture() }));
  const led = glow('#ffb04a');
  led.position.copy(BUOY).add(new THREE.Vector3(0, 0.36, 0));
  scene.add(led);
  const rxLed = glow('#8FD6A4');
  rxLed.position.copy(receiver.position).add(new THREE.Vector3(0, 0.5, 0));
  scene.add(rxLed);
  const TRAIL = 14;
  const packet = Array.from({ length: TRAIL }, () => {
    const s = glow('#9fe8e4');
    s.visible = false;
    scene.add(s);
    return s;
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 0.95, 48), new THREE.MeshBasicMaterial({ color: '#8FD6A4', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  ring.position.copy(rxAntenna);
  scene.add(ring);
  const probeGlow = probes.map((p) => {
    const s = glow('#5CC8C4');
    s.position.copy(p.position);
    s.scale.setScalar(0.25);
    s.material.opacity = 0;
    s.renderOrder = -2; // under the water: drawn first, seen through it
    buoy.add(s); // on the probe, swaying with the buoy
    return s;
  });

  // Under the surface, for the probes: shafts of sun and glacial flour hanging
  // in the water round the line. Drawn before the lake, so it veils them.
  const under = new THREE.Group();
  under.position.copy(BUOY);
  under.visible = false;
  scene.add(under);
  const underU = { uOn: { value: 0 }, uTime: { value: 0 }, uPx: { value: 1 } };
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: underU,
    vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uOn, uTime; varying vec2 vUv;
      void main() {
        // Bright under the surface, dying away with depth, soft at the sides, and wavering.
        float a = pow(vUv.y, 1.8) * pow(sin(3.14159 * vUv.x), 2.0) * (0.7 + 0.3 * sin(uTime * 0.8 + vUv.x * 5.0 + vUv.y * 3.0));
        gl_FragColor = vec4(0.72, 0.95, 0.92, a * uOn * 0.5);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  });
  const shaftGeo = new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0);
  const ur = rng(313);
  const shafts = Array.from({ length: 7 }, () => {
    const m = new THREE.Mesh(shaftGeo, shaftMat);
    m.position.set((ur() - 0.5) * 4.4, -0.03, -0.4 - ur() * 2.6);
    m.scale.set(0.18 + ur() * 0.4, 2.6 + ur() * 1.4, 1);
    m.userData.lean = 0.12 + ur() * 0.12;
    m.renderOrder = -2;
    under.add(m);
    return m;
  });
  const _sp = new THREE.Vector3();
  const MOTES = 260, mp = new Float32Array(MOTES * 3);
  for (let i = 0; i < MOTES; i++) mp.set([(ur() - 0.5) * 4.6, -0.06 - ur() * 3, (ur() - 0.5) * 4.6], i * 3);
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const motes = new THREE.Points(moteGeo, new THREE.ShaderMaterial({
    uniforms: underU,
    vertexShader: /* glsl */ `uniform float uTime, uPx;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.21 + position.y * 3.1) * 0.08;
        p.y += sin(uTime * 0.13 + position.x * 2.3) * 0.05;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(6.0 / -mv.z, 1.0, 4.0) * uPx;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `uniform float uOn;
      void main() {
        float a = smoothstep(1.0, 0.2, length(gl_PointCoord - 0.5) * 2.0) * uOn * 0.6;
        gl_FragColor = vec4(0.86, 0.97, 0.95, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  motes.renderOrder = -2;
  motes.frustumCulled = false;
  under.add(motes);

  // The arc a packet takes: up over the lake and down to the ridge.
  const arc = (k, out) => {
    out.lerpVectors(txAntenna, rxAntenna, k);
    out.y += Math.sin(k * Math.PI) * 13;
    return out;
  };
  // The link itself, drawn faintly while the story is about it.
  const path = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(Array.from({ length: 64 }, (_, i) => arc(i / 63, new THREE.Vector3()))),
    new THREE.LineDashedMaterial({ color: '#9fe8e4', dashSize: 0.9, gapSize: 0.7, transparent: true, opacity: 0, depthWrite: false, fog: false }),
  );
  path.computeLineDistances();
  scene.add(path);

  const FLIGHT = 1.8;
  const st = { clock: 0, next: 2, flying: -1, tampered: false, armed: false, flipAt: 0.42, rejected: 504, verdict: 0, verdictT: 9 };
  const CYAN = new THREE.Color('#9fe8e4'), RED = new THREE.Color('#ff5a4a'), GREEN = new THREE.Color('#8FD6A4');
  const send = () => { st.flying = 0; st.tampered = st.armed; st.armed = false; };

  function update(env) {
    const { pal, sunDir, lightDir, lightColor, lightI, time, dt, camera, fog, flash = 0 } = env;
    key.position.copy(lightDir).multiplyScalar(500);
    key.color.copy(lightColor);
    key.intensity = lightI * 1.1;
    hemi.color.copy(pal.zenith).lerp(pal.horizon, 0.3);
    hemi.groundColor.copy(pal.horizon).multiplyScalar(0.5);
    hemi.intensity = pal.hemiI * 1.15 + flash;
    scene.fog.color.copy(pal.fog);
    scene.fog.density = fog;
    wu.uTime.value = time;
    wu.uSunDir.value.copy(sunDir);
    wu.uSunColor.value.copy(pal.sun).multiplyScalar(Math.max(0, pal.sunI) * clamp01(sunDir.y * 20) * 0.6);
    wu.uMoonDir.value.copy(env.moonDir);
    wu.uMoonColor.value.setRGB(0.6, 0.68, 0.85).multiplyScalar(env.moonLight);
    wu.uDeep.value.copy(LAKE).multiplyScalar(0.2 + 0.8 * (1 - pal.night * 0.9));
    wu.uFogColor.value.copy(pal.fog);
    wu.uFogDensity.value = fog;

    // Under the surface: as clear as the story has made the water, and as
    // bright as the day; the shafts turn to face the eye and lean to the sun.
    const uw = wu.uClear.value * (0.3 + 0.7 * clamp01(lightI));
    under.visible = uw > 0.01;
    if (under.visible) {
      underU.uOn.value = uw;
      underU.uTime.value = time;
      underU.uPx.value = env.px ?? 1;
      shafts.forEach((m) => { m.lookAt(camera.position.x, m.getWorldPosition(_sp).y, camera.position.z); m.rotateZ(m.userData.lean); });
    }

    // The buoy rides small waves.
    buoy.position.y = Math.sin(time * 1.3) * 0.012;
    buoy.rotation.z = Math.sin(time * 1.1) * 0.05;
    buoy.rotation.x = Math.sin(time * 0.9 + 1) * 0.04;

    // Every 15 seconds, a packet. The LED flashes as it goes.
    st.clock += dt;
    if (st.flying < 0 && st.clock >= st.next) { send(); st.next = st.clock + 15; }
    led.material.opacity = st.flying >= 0 && st.flying < 0.25 ? 1 : 0.2 + 0.1 * Math.sin(time * 2);
    if (st.flying >= 0) {
      st.flying += dt;
      const k = clamp01(st.flying / FLIGHT);
      const bad = st.tampered && k > st.flipAt;
      packet.forEach((s, i) => {
        const kk = clamp01(k - i * 0.012);
        s.visible = kk > 0 && k < 1;
        arc(kk, s.position);
        const flick = st.tampered && Math.abs(k - st.flipAt) < 0.05 ? (Math.sin(time * 90) > 0 ? 1 : 0.2) : 1;
        s.material.color.copy(bad ? RED : CYAN).multiplyScalar(flick);
        s.material.opacity = (1 - i / TRAIL) * 0.9;
      });
      if (k >= 1) {
        st.flying = -1;
        st.verdict = st.tampered ? -1 : 1;
        st.verdictT = 0;
        if (st.tampered) { st.rejected++; onRejected?.(st.rejected); }
        packet.forEach((s) => { s.visible = false; });
      }
    }
    // The receiver's answer: a green ring, or a red one and a refusal.
    st.verdictT += dt;
    const vr = clamp01(st.verdictT / 1.1);
    ring.material.opacity = st.verdict ? (1 - vr) * 0.9 : 0;
    ring.material.color.copy(st.verdict < 0 ? RED : GREEN);
    ring.scale.setScalar(0.4 + vr * 1.6);
    ring.lookAt(camera.position);
    rxLed.material.color.copy(st.verdict < 0 && vr < 1 ? RED : GREEN);
    rxLed.material.opacity = st.verdict && vr < 1 ? 1 : 0.55 + 0.2 * Math.sin(time * 3);
    if (vr >= 1) st.verdict = 0;

    // Lights keep a size on screen, so they read from the valley shot too.
    const near = (p, base, max) => base * THREE.MathUtils.clamp(camera.position.distanceTo(p) / 6, 1, max);
    led.scale.setScalar(near(led.position, 0.08, 40));
    rxLed.scale.setScalar(near(rxLed.position, 0.12, 30));
    packet.forEach((s, i) => s.scale.setScalar((i === 0 ? 0.5 : 0.34 * (1 - i / TRAIL)) * THREE.MathUtils.clamp(camera.position.distanceTo(s.position) / 14, 0.4, 8)));
  }

  const shots = {
    lake: {
      valley: { pos: new THREE.Vector3(-24, 30, 125), target: new THREE.Vector3(0, 14, -300), fov: 48 },
      // Low on the water and looking up the valley, a little wide: the buoy
      // stands against the peaks and the sky, not a wall of rock.
      buoy: { pos: BUOY.clone().add(new THREE.Vector3(0.35, 0.15, 1.3)), target: BUOY.clone().add(new THREE.Vector3(0, 0.3, 0)), fov: 46 },
      probes: { pos: BUOY.clone().add(new THREE.Vector3(2.1, 0.55, 2.3)), target: BUOY.clone().add(new THREE.Vector3(0, -1.35, 0)), fov: 46 },
      // Low on the water just behind the buoy, looking at the dam: the arc
      // rises from it against the sky and comes down on the receiver.
      link: { pos: new THREE.Vector3(10.5, 1.1, -26), target: new THREE.Vector3(-8, 7, 22), fov: 44, narrow: { target: new THREE.Vector3(-15, 6, 20) } },
      // Behind the receiver on the dam, looking up the lake: packets arc in from the buoy.
      tamper: { pos: new THREE.Vector3(-38, 13, 70), target: new THREE.Vector3(0, 5, 20), fov: 44 },
      end: { pos: new THREE.Vector3(16, 46, 175), target: new THREE.Vector3(0, 18, -320), fov: 46 },
    },
  };
  // Where the camera comes down from, through the cloud.
  const ARRIVE = { pos: new THREE.Vector3(0, 150, 330), target: new THREE.Vector3(0, 30, -200), fov: 54 };

  const story = {
    reset() { wu.uOpacity.value = 1; wu.uClear.value = 0; path.material.opacity = 0; probeMat.emissiveIntensity = 0; probeGlow.forEach((s) => { s.material.opacity = 0; }); },
    update(id, shot, t, dt = 1 / 60) {
      // Under the surface for the probes: the water clears, each probe reads in turn.
      const under = shot === 'probes';
      const k = 1 - Math.exp(-dt * 3.5); // the same pace at any frame rate
      wu.uOpacity.value = THREE.MathUtils.lerp(wu.uOpacity.value, under ? 0.42 : 1, k);
      wu.uClear.value = THREE.MathUtils.lerp(wu.uClear.value, under ? 1 : 0, k);
      path.material.opacity = THREE.MathUtils.lerp(path.material.opacity, shot === 'link' || shot === 'tamper' ? 0.9 : 0, k);
      probeGlow.forEach((s, i) => { s.material.opacity = under ? clamp01(Math.sin(t * 2.2 - i * 0.6) * 2) * 0.9 : 0; });
      probeMat.emissiveIntensity = under ? 0.6 : 0;
      // In the link beats the first packet goes a second in, not up to 15 later.
      if ((shot === 'link' || shot === 'tamper') && t < 0.05 && st.flying < 0) st.next = Math.min(st.next, st.clock + 1);
    },
    /** The visitor's bit flip: the packet that goes now is corrupted in flight. */
    tamper() {
      st.armed = true;
      if (st.flying < 0) { send(); st.next = st.clock + 15; } else st.next = Math.min(st.next, st.clock + FLIGHT + 0.4);
    },
    rejected: () => st.rejected,
  };

  return { scene, water, update, shots, story, ARRIVE, resize(w, h) { water.resize(w, h); } };
}
