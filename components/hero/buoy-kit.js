// What the lake story opens up: the buoy's electronics on their perfboard, the
// 63 bytes of one packet, the lake a barometer would report, the valley down
// to Tangu with its seven repeaters, and the pipeline behind the receiver.
// Each piece is acted out by a GSAP timeline the story scrubs, so stepping back
// plays it back. Facts from the firmware (aqs_common.h, AquaSense_Sender.ino).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import gsap from 'gsap';
import { clamp01, glowTexture, smooth } from './kit';

export const colored = (g, hex) => {
  const n = g.index ? g.toNonIndexed() : g;
  if (n.attributes.uv) n.deleteAttribute('uv');
  const c = new THREE.Color(hex), a = new Float32Array(n.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) a.set([c.r, c.g, c.b], i);
  n.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return n;
};
const box = (w, h, d, x, y, z, hex) => colored(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);

/** The five boards, drawn to one scale (the XIAO is 21 mm long) and far over life size. */
function boards() {
  const B = 0.0042;
  return {
    // Hand-soldered perfboard: the holes in rows, the headers the others sit on.
    perf: mergeGeometries([
      box(0.2, B, 0.15, 0, 0, 0, '#7a5a2c'),
      ...Array.from({ length: 11 }, (_, i) => Array.from({ length: 8 }, (_, j) => box(0.0055, 0.001, 0.0055, -0.085 + i * 0.017, B / 2 + 0.0004, -0.06 + j * 0.017, '#d9b867'))).flat(),
      box(0.012, 0.012, 0.09, -0.05, 0.008, 0, '#17191c'), box(0.012, 0.012, 0.09, 0.05, 0.008, 0, '#17191c'),
    ]),
    // XIAO ESP32-S3: black board, silver can, USB-C at one end, two rows of seven pads.
    xiao: mergeGeometries([
      box(0.098, B, 0.082, 0, 0, 0, '#14171a'),
      box(0.05, 0.008, 0.05, 0.012, 0.006, 0, '#b9bec3'), box(0.036, 0.0008, 0.004, 0.012, 0.0104, 0.012, '#878d93'),
      box(0.022, 0.011, 0.032, -0.042, 0.0072, 0, '#d3d7da'), box(0.002, 0.006, 0.024, -0.0535, 0.0072, 0, '#22262a'),
      box(0.006, 0.004, 0.006, 0.044, 0.004, 0.026, '#3d7bd0'),
      ...Array.from({ length: 7 }, (_, i) => box(0.0055, 0.003, 0.0045, -0.036 + i * 0.012, 0.0026, 0.038, '#c9a24a')),
      ...Array.from({ length: 7 }, (_, i) => box(0.0055, 0.003, 0.0045, -0.036 + i * 0.012, 0.0026, -0.038, '#c9a24a')),
    ]),
    // The LoRa radio: the shielded SX1262 module and its antenna lead.
    radio: mergeGeometries([
      box(0.098, B, 0.082, 0, 0, 0, '#1d2d25'),
      box(0.052, 0.009, 0.044, -0.008, 0.0066, 0, '#c8ccd0'), box(0.04, 0.0008, 0.003, -0.008, 0.0114, -0.01, '#8f959b'), box(0.03, 0.0008, 0.003, -0.012, 0.0114, 0, '#8f959b'),
      colored(new THREE.CylinderGeometry(0.0055, 0.0055, 0.006, 14).translate(0.036, 0.005, 0.022), '#d7b35a'),
      colored(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.036, 0.008, 0.022], [0.05, 0.014, 0.018], [0.075, 0.018, 0.004], [0.1, 0.05, -0.004]].map((p) => new THREE.Vector3(...p))), 24, 0.0017, 7), '#22262a'),
    ]),
    // BMP388: a small breakout with the sensor can and its vent.
    baro: mergeGeometries([
      box(0.07, B, 0.056, 0, 0, 0, '#1f3f78'),
      box(0.014, 0.006, 0.014, 0, 0.005, 0, '#cfd3d6'), box(0.003, 0.0008, 0.003, 0.003, 0.0085, 0.003, '#1a1c1f'),
      box(0.008, 0.003, 0.005, -0.018, 0.0036, 0.01, '#24282c'), box(0.008, 0.003, 0.005, 0.018, 0.0036, -0.008, '#24282c'),
      ...Array.from({ length: 6 }, (_, i) => box(0.0055, 0.003, 0.0055, -0.025 + i * 0.01, 0.0026, 0.022, '#c9a24a')),
    ]),
    // The GPS: a ceramic patch antenna on its board.
    gps: mergeGeometries([
      box(0.12, B, 0.084, 0, 0, 0, '#20365f'),
      box(0.056, 0.016, 0.056, 0.016, 0.0102, 0, '#c8b892'), box(0.04, 0.0012, 0.04, 0.016, 0.0188, 0, '#dcdfe1'), box(0.0045, 0.0018, 0.0045, 0.019, 0.02, 0.005, '#8d7f5e'),
      ...Array.from({ length: 9 }, (_, i) => box(0.0055, 0.003, 0.0055, -0.052, 0.0026, -0.034 + i * 0.0085, '#c9a24a')),
    ]),
  };
}

/** The electronics, folded inside the housing until the story lifts them out. `cap` is what lifts off. */
export function createInside(mat, cap) {
  const group = new THREE.Group(), g = boards();
  // name: [height above the deck when opened, sideways, turn]
  const SPOT = { perf: [0.17, 0, 0.12], xiao: [0.3, -0.05, 0.42], radio: [0.43, 0.02, -0.2], baro: [0.55, -0.05, 0.55], gps: [0.67, 0.01, 0.22] };
  const LEAN = 0.62; // tipped toward the eye, as you would hold a board to look at it
  const parts = Object.fromEntries(Object.entries(SPOT).map(([name]) => {
    const m = new THREE.Mesh(g[name], mat);
    m.position.y = 0.09;
    m.scale.setScalar(0.25);
    group.add(m);
    return [name, m];
  }));
  const tl = gsap.timeline({ paused: true });
  tl.to(cap.position, { y: 0.8, duration: 1.5, ease: 'power3.inOut' }, 0);
  Object.entries(SPOT).forEach(([name, [y, x, turn]], i) => {
    const m = parts[name], at = 0.4 + i * 0.13;
    tl.to(m.position, { x, y, duration: 1.1, ease: 'power3.out' }, at)
      .to(m.scale, { x: 1.35, y: 1.35, z: 1.35, duration: 0.9, ease: 'power3.out' }, at)
      .fromTo(m.rotation, { x: 0, y: -1.2 }, { x: LEAN, y: turn, duration: 1.3, ease: 'power2.out' }, at);
  });
  let k = 0;
  group.visible = false;
  return {
    group, parts,
    update(open, dt, time) {
      k = clamp01(k + (open ? dt / 1.7 : -dt / 0.8));
      group.visible = k > 0;
      tl.progress(k);
      if (k > 0) group.rotation.y = Math.sin(time * 0.35) * 0.22 * k;
    },
    reset() { k = 0; tl.progress(0); group.visible = false; group.rotation.y = 0; },
  };
}

const HEADER = new THREE.Color('#e6ecee'), PLAIN = new THREE.Color('#7f9aa6'), SEALED = new THREE.Color('#46b8b4'), TAG = new THREE.Color('#8FD6A4');
/**
 * One packet, byte by byte, over the buoy: 14 of header, 33 of reading, 16 of
 * tag. The reading comes up legible, is sealed (each byte turns over), and only
 * then is the tag stamped on. After that it closes up into the light that flies.
 */
export function createPacket(from, onSend) {
  const N = 63, S = 0.068, GAP = 0.05;
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.056, 0.056, 0.02), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.38, metalness: 0.05, emissive: '#ffffff', emissiveIntensity: 0.14 }), N);
  mesh.frustumCulled = false;
  mesh.visible = false;
  const kind = (i) => (i < 14 ? 0 : i < 47 ? 1 : 2);
  const slot = (i) => new THREE.Vector3((Math.floor(i / 7) - 4) * S + (kind(i) - 1) * GAP, (3 - (i % 7)) * S, 0);
  const bytes = Array.from({ length: N }, (_, i) => ({ at: slot(i), k: 0, turn: 0, on: 0 }));
  const all = { fold: 0 };
  const tl = gsap.timeline({ paused: true });
  tl.to(bytes.slice(0, 14), { k: 1, duration: 0.7, ease: 'power3.out', stagger: 0.025 }, 0.3)
    .to(bytes.slice(14, 47), { k: 1, duration: 0.7, ease: 'power3.out', stagger: 0.022 }, 0.9)
    .to(bytes.slice(14, 47), { turn: 1, duration: 0.5, ease: 'power2.inOut', stagger: 0.022 }, 2.9)
    .to(bytes.slice(47), { k: 1, duration: 0.45, ease: 'back.out(1.6)', stagger: 0.03 }, 4.5)
    .to(all, { fold: 1, duration: 0.7, ease: 'power3.in' }, 11);
  const LOOP = 15.5;
  const centre = new THREE.Vector3(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  const X = new THREE.Vector3(1, 0, 0);
  let sentAt = -1, show = 0;
  // Coloured from the start: instance colours are their own shader variant, and it should link behind the cloud.
  for (let i = 0; i < N; i++) mesh.setColorAt(i, PLAIN);
  // Rewritten every frame. Declared static, D3D keeps rebuilding them: a quarter of a second each showing.
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  return {
    mesh, centre,
    /** The middle of a group of bytes (0 header, 1 reading, 2 tag), a little above or below it. */
    groupAt(k, dy, out) {
      const xs = bytes.filter((_, i) => kind(i) === k).map((b) => b.at.x);
      return out.set((Math.min(...xs) + Math.max(...xs)) / 2, dy, 0).applyQuaternion(mesh.quaternion).add(centre);
    },
    update(on, t, dt, camera) {
      show = clamp01(show + (on ? dt * 4 : -dt * 3));
      mesh.visible = show > 0;
      if (!mesh.visible) { sentAt = -1; return; }
      const u = t % LOOP, lap = Math.floor(t / LOOP);
      if (on) tl.time(u);
      if (on && u > 11.7 && sentAt !== lap) { sentAt = lap; onSend(); }
      mesh.position.set(0, 0, 0);
      // Square to the eye, but level.
      mesh.quaternion.setFromAxisAngle(p.set(0, 1, 0), Math.atan2(camera.position.x - centre.x, camera.position.z - centre.z));
      bytes.forEach((b, i) => {
        p.copy(b.at).applyQuaternion(mesh.quaternion).add(centre);
        p.lerpVectors(from, p, b.k * (1 - all.fold));
        if (kind(i) === 2) p.y += (1 - b.k) * 0.3;
        q2.setFromAxisAngle(X, b.turn * Math.PI);
        const size = clamp01(b.k * 3) * (1 - all.fold * 0.9) * smooth(show) * (all.fold >= 1 ? 0 : 1);
        // The instances carry their own place: the mesh only lends its turn.
        m4.compose(p, q.copy(mesh.quaternion).multiply(q2), s.setScalar(Math.max(1e-4, size)));
        mesh.setMatrixAt(i, m4);
        const kd = kind(i);
        mesh.setColorAt(i, kd === 0 ? HEADER : kd === 2 ? TAG : c.copy(PLAIN).lerp(SEALED, b.turn));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      mesh.matrix.identity(); mesh.matrixAutoUpdate = false; mesh.matrixWorldNeedsUpdate = true;
    },
    reset() { show = 0; sentAt = -1; mesh.visible = false; },
  };
}

/** The lake as a barometer would report it: a survey sheet that climbs 8 m when the weather drops 1 hPa. */
export function createGhost(centre) {
  const u = { uOn: { value: 0 }, uTime: { value: 0 }, uC: { value: centre } };
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: /* glsl */ `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `uniform float uOn, uTime; uniform vec3 uC; varying vec3 vW;
      void main() {
        vec2 p = vW.xz - uC.xz;
        vec2 q = p * 1.25;
        vec2 g = abs(fract(q) - 0.5) / fwidth(q);
        float line = 1.0 - min(min(g.x, g.y), 1.0);
        float d = length(p), fade = smoothstep(7.0, 1.5, d);
        // Rings run out from the staff, as from anything standing in water.
        float ring = pow(0.5 + 0.5 * sin(d * 9.0 - uTime * 2.2), 10.0) * exp(-d * 0.9);
        gl_FragColor = vec4(mix(vec3(0.5, 0.8, 0.86), vec3(1.0), max(line, ring)), (0.34 + 0.32 * line + 0.35 * ring) * fade * uOn);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }));
  sheet.position.copy(centre);
  sheet.renderOrder = 3;
  // A staff beside the buoy, a tick for every metre.
  const staff = new THREE.Mesh(mergeGeometries([
    box(0.012, 0.92, 0.012, 0, 0.46, 0, '#f2f5f6'),
    ...Array.from({ length: 9 }, (_, i) => box(i % 4 ? 0.05 : 0.09, 0.008, 0.012, i % 4 ? 0.025 : 0.045, i * 0.1, 0, i === 8 ? '#5CC8C4' : '#f2f5f6')),
  ]), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, fog: false }));
  staff.position.copy(centre).add(new THREE.Vector3(0.42, 0, 0.1));
  const group = new THREE.Group();
  group.add(sheet, staff);
  group.visible = false;
  let k = 0;
  return {
    group, sheet, staff,
    update(on, t, dt) {
      k = clamp01(k + (on ? dt * 1.4 : -dt * 2.5));
      group.visible = k > 0;
      u.uOn.value = k; u.uTime.value = t; staff.material.opacity = k;
      // Up over three seconds, held, and down again as the weather passes.
      const f = (t - 1.2) % 11;
      sheet.position.y = 0.8 * (f < 0 ? 0 : f < 3 ? smooth(f / 3) : f < 7.5 ? 1 : 1 - smooth(clamp01((f - 7.5) / 2.5)));
    },
    reset() { k = 0; group.visible = false; },
  };
}

const spriteOf = (hex) => new THREE.Sprite(new THREE.SpriteMaterial({ color: new THREE.Color(hex), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, map: glowTexture() }));

/** Seven masts on alternate ridges, 25 km down the valley, and the hops between them. */
export function createRelay({ ground, bend, start, zEnd }) {
  const group = new THREE.Group();
  const HOPS = 8, pts = [start.clone()];
  for (let i = 1; i < HOPS; i++) {
    const z = start.z + ((zEnd - start.z) * i) / HOPS, side = i % 2 ? 1 : -1;
    // Up the valley's shoulder until the ground is a real ridge, not its floor.
    let best = null;
    for (let d = 95; d <= 190; d += 8) { const x = bend(z) + side * d, y = ground(x, z); if (!best || y > best.y + 6) best = new THREE.Vector3(x, y, z); if (d > 140 && best.y > ground(bend(z), z) + 70) break; }
    pts.push(best.setY(best.y + 5));
  }
  pts.push(new THREE.Vector3(bend(zEnd), ground(bend(zEnd), zEnd) + 5, zEnd));
  const mastGeo = mergeGeometries([
    colored(new THREE.CylinderGeometry(0.35, 0.6, 9, 6), '#c4cace'), box(4.5, 0.4, 0.4, 0, 3.4, 0, '#c4cace'),
  ]);
  const masts = new THREE.InstancedMesh(mastGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), HOPS);
  const m4 = new THREE.Matrix4();
  pts.slice(1).forEach((p, i) => masts.setMatrixAt(i, m4.makeTranslation(p.x, p.y - 3, p.z)));
  group.add(masts);
  const arc = (i, k, out) => { out.lerpVectors(pts[i], pts[i + 1], k); out.y += Math.sin(k * Math.PI) * 26; return out; };
  const linePts = [];
  for (let i = 0; i < HOPS; i++) for (let j = 0; j <= 24; j++) linePts.push(arc(i, j / 24, new THREE.Vector3()));
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(linePts), new THREE.LineBasicMaterial({ color: '#9fe8e4', transparent: true, opacity: 0, depthWrite: false, fog: false }));
  group.add(line);
  const lamps = pts.map((p, i) => { const s = spriteOf(i === 0 ? '#ffb04a' : i === HOPS ? '#8FD6A4' : '#d9f6f4'); s.position.copy(p); group.add(s); return s; });
  const pulse = Array.from({ length: 10 }, () => { const s = spriteOf('#9fe8e4'); group.add(s); return s; });
  group.visible = false;
  let k = 0;
  return {
    group, pts,
    update(on, t, dt, camera) {
      k = clamp01(k + (on ? dt : -dt * 2));
      group.visible = k > 0;
      if (!group.visible) return;
      // Hop by hop: a second each, as fast as it is pleasant to follow.
      const head = Math.max(0, (t - 1) % (HOPS + 2.5));
      line.geometry.setDrawRange(0, Math.min(linePts.length, Math.ceil(clamp01(t / 5) * linePts.length)));
      line.material.opacity = 0.5 * k;
      const size = (p, a) => a * camera.position.distanceTo(p) * Math.tan((camera.fov * Math.PI) / 360) * 0.06;
      lamps.forEach((s, i) => { const hot = clamp01(1 - Math.abs(head - i) * 1.6); s.scale.setScalar(size(s.position, 1 + hot * 1.4)); s.material.opacity = k * (0.65 + 0.35 * hot); });
      pulse.forEach((s, i) => { const h = head - i * 0.035; s.visible = h > 0 && h < HOPS; if (s.visible) { arc(Math.floor(h), smooth(h % 1), s.position); s.scale.setScalar(size(s.position, 1.3 * (1 - i / 10))); s.material.opacity = k * (1 - i / 10); } });
    },
    reset() { k = 0; group.visible = false; },
  };
}

/** After the receiver: MQTT into Kafka, which feeds the alert rules and the risk model, and both feed the warning. */
export function createPipeline(origin, right) {
  const group = new THREE.Group();
  const P = { receiver: [0, 0], kafka: [0, 1.05], flink: [-0.85, 2.1], model: [0.85, 2.1], alert: [0, 3.15] };
  const at = Object.fromEntries(Object.entries(P).map(([n, [x, y]]) => [n, origin.clone().addScaledVector(right, x * 2.1).add(new THREE.Vector3(0, y * 1.9, 0))]));
  const EDGES = [['receiver', 'kafka', 0], ['kafka', 'flink', 1], ['kafka', 'model', 1], ['flink', 'alert', 2], ['model', 'alert', 2]];
  const line = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(EDGES.flatMap(([a, b]) => [at[a], at[b]])), new THREE.LineBasicMaterial({ color: '#9fe8e4', transparent: true, opacity: 0, depthWrite: false, fog: false }));
  group.add(line);
  const nodes = Object.entries(at).map(([n, p], i) => {
    const s = spriteOf(n === 'alert' ? '#ffb04a' : '#bfeeec'); s.position.copy(p); s.scale.setScalar(0.9); group.add(s);
    return { s, stage: n === 'alert' ? 3 : i === 0 ? 0 : i === 1 ? 1 : 2 };
  });
  const dots = EDGES.map(([a, b, stage]) => { const s = spriteOf('#ffffff'); s.scale.setScalar(0.55); group.add(s); return { s, a: at[a], b: at[b], stage }; });
  group.visible = false;
  let k = 0;
  return {
    group, at,
    update(on, t, dt) {
      k = clamp01(k + (on ? dt * 1.5 : -dt * 3));
      group.visible = k > 0;
      line.material.opacity = 0.45 * k;
      const f = ((t * 1.1) % 4.4);
      dots.forEach((d) => { const h = f - d.stage; d.s.visible = h > 0 && h < 1; d.s.position.lerpVectors(d.a, d.b, smooth(clamp01(h))); d.s.material.opacity = k; });
      nodes.forEach((n) => { const hot = clamp01(1 - Math.abs(f - n.stage) * 1.8); n.s.material.opacity = k * (0.6 + 0.4 * hot); n.s.scale.setScalar(0.8 + hot * 0.7); });
    },
    reset() { k = 0; group.visible = false; },
  };
}
