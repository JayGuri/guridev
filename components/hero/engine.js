// The hero's engine: Mumbai right now, from the real sun, moon, weather and
// tide, with four things in it that open a story. It owns the renderer, the
// camera, the light (one owner: sun by day, moon by night), the clock, and
// the trip to the glacial lake and back.

import * as THREE from 'three';
import { getPosition, getMoonPosition, getMoonIllumination } from 'suncalc';
import { palette, createSky, createClouds } from './sky';
import { buildMumbai } from './mumbai';
import { bearingDir, FACING, clamp01, easeInOut, breathe } from './kit';
import { gpuPace, IDLE_GAP } from '../../lib/gpu-pace';

const D2R = Math.PI / 180;
const MUMBAI = { lat: 19.04, lng: 72.82, facing: FACING };
// The lake stands where South Lhonak is, in north Sikkim, and its sun is the
// real sun there on a clear morning (08:40 today), whatever the hour in
// Mumbai: the story needs the light. The valley looks north-north-west, up
// toward its glacier.
const HIMALAYA = { lat: 27.9, lng: 88.2, facing: 345 };

/** What the weather means for the picture. data: the /api/mumbai reply. */
export function weatherFrom(data, override) {
  let cloud = (data?.cloud ?? 12) / 100, rain = 0, storm = false, mist = 0;
  const code = data?.code ?? 0;
  if (code >= 51 && code <= 57) rain = 0.3;
  if (code >= 61 && code <= 67) rain = code >= 65 ? 0.95 : code >= 63 ? 0.7 : 0.45;
  if (code >= 80 && code <= 82) rain = 0.55 + (code - 80) * 0.2;
  if (code >= 95) { rain = 0.9; storm = true; }
  if (code === 45 || code === 48) mist = 1;
  if (data?.rain > 0) rain = Math.max(rain, Math.min(1, 0.3 + data.rain / 6));
  if (override === 'clear') { cloud = 0.04; rain = 0; storm = false; mist = 0; }
  if (override === 'cloudy') { cloud = 0.8; rain = 0; storm = false; }
  if (override === 'rain') { rain = 0.75; storm = false; }
  if (override === 'storm') { rain = 0.9; storm = true; }
  if (override === 'fog') { mist = 1; rain = 0; }
  if (rain > 0) cloud = Math.max(cloud, 0.88);
  const vis = Math.max(300, data?.vis ?? 9000) / 10; // units
  const fog = THREE.MathUtils.clamp(1.8 / vis, 0.0013, 0.008) * (1 + rain * 1.6 + mist * 2.2);
  return { cloud: clamp01(cloud), rain, storm, fog, wind: data?.wind ?? 12, tide: (data?.tide ?? 0) / 10, waves: data?.waves ?? 0.6 };
}

/** Now, or a Mumbai time and date from the address (?at=18:30&date=2026-06-21), for checking the look. */
function startDate(o) {
  const now = new Date();
  if (!o.at && !o.date) return now;
  const ist = new Date(now.getTime() + 5.5 * 3600e3);
  let y = ist.getUTCFullYear(), m = ist.getUTCMonth(), d = ist.getUTCDate(), hh = ist.getUTCHours(), mm = ist.getUTCMinutes();
  if (/^\d{4}-\d{2}-\d{2}$/.test(o.date ?? '')) { [y, m, d] = o.date.split('-').map(Number); m -= 1; }
  if (/^\d{1,2}:\d{2}$/.test(o.at ?? '')) [hh, mm] = o.at.split(':').map(Number);
  return new Date(Date.UTC(y, m, d, hh, mm) - 5.5 * 3600e3);
}

function astro(date, place) {
  const s = getPosition(date, place.lat, place.lng);
  const m = getMoonPosition(date, place.lat, place.lng);
  return {
    sunAlt: s.altitude,
    sunDir: bearingDir(s.azimuth, s.altitude, new THREE.Vector3(), place.facing),
    moonDir: bearingDir(m.azimuth, m.altitude, new THREE.Vector3(), place.facing),
    moonFrac: getMoonIllumination(date).fraction,
  };
}

/** The home framing: level, the horizon a little above the middle, the lens shifted (no tilt) so the pylon stays upright. */
function homeView(aspect) {
  if (aspect >= 1.12) {
    const fov = THREE.MathUtils.clamp((2 * Math.atan(Math.tan(29.5 * D2R) / aspect)) / D2R, 24, 42);
    return { pos: new THREE.Vector3(0, 1, 0), yaw: 0, fov, sx: 0, sy: 0.12 };
  }
  // Narrow screens see a slice: the pylon, the mountain and the boats, with
  // the horizon low enough that the pylon's top clears the lines above it,
  // and on shorter phones a little higher so the boats clear the name.
  const sy = THREE.MathUtils.clamp(0.15 + (aspect - 0.46) * 0.45, 0.15, 0.2);
  return { pos: new THREE.Vector3(0, 1.1, 0), yaw: 3.5, fov: THREE.MathUtils.clamp(44 / Math.max(aspect, 0.45) ** 0.35, 44, 58), sx: 0, sy };
}

export async function createEngine({ canvas, veil, tier = 'high', reduced = false, overrides = {}, onReady, onPick, onHover, onRejected, onLost, onError }) {
  const host = canvas.parentElement;
  let W = Math.max(1, host.clientWidth), H = Math.max(1, host.clientHeight);
  // A phone's screen is dense but small: it gets a sharper picture than one
  // pixel to a point, but no edge smoothing, which costs four times the memory
  // on a device that kills a page for using too much. The loop steps the
  // pixels down if that is too slow.
  let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  if (tier !== 'high') dpr = Math.max(1, Math.min(dpr, Math.sqrt(800_000 / (W * H))));
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: tier === 'high', powerPreference: 'high-performance', alpha: false, stencil: false });
    renderer.debug.checkShaderErrors = process.env.NODE_ENV !== 'production'; // asking after each one holds the page up
  } catch (e) {
    onError?.(e);
    return null;
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.setPixelRatio(dpr);
  renderer.setSize(W, H, false);

  const camera = new THREE.PerspectiveCamera(36, W / H, 0.05, 12000);
  camera.layers.enable(1);
  const lookTarget = new THREE.Vector3();
  const view = { pos: new THREE.Vector3(), target: new THREE.Vector3(), fov: 36, sx: 0, sy: 0 };
  const homeOf = () => {
    const h = homeView(W / H);
    return { pos: h.pos.clone(), target: h.pos.clone().add(new THREE.Vector3(Math.sin(h.yaw * D2R), 0, -Math.cos(h.yaw * D2R)).multiplyScalar(100)), fov: h.fov, sx: h.sx, sy: h.sy };
  };
  const applyView = (v) => {
    camera.position.copy(v.pos);
    lookTarget.copy(v.target);
    camera.lookAt(lookTarget);
    camera.fov = v.fov;
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    // Shift the lens rather than tilt the camera, so verticals stay vertical.
    camera.projectionMatrix.elements[8] = -v.sx;
    camera.projectionMatrix.elements[9] = -v.sy;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  };
  Object.assign(view, homeOf());
  applyView(view);
  await breathe(); // starting WebGL took a while by itself

  // ── Worlds ──
  const sky = createSky({ stars: tier === 'high' ? 1800 : 900 });
  const mumbai = await buildMumbai({ tier, width: W * dpr, height: H * dpr, unstrung: overrides.still });
  const mClouds = await createClouds({ max: tier === 'high' ? 40 : 20 });
  mumbai.scene.add(mClouds.group, sky.group);
  const sizeWorlds = () => { mumbai.resize(W, H, dpr); lake?.resize(W * dpr, H * dpr); };
  let lake = null, lClouds = null, lakeLoading = null;
  sizeWorlds();
  const loadLake = () => (lakeLoading ??= import('./lake').then(async ({ buildLake }) => {
    lake = await buildLake({ tier, width: W * dpr, height: H * dpr, onRejected });
    lClouds = await createClouds({ max: tier === 'high' ? 18 : 10, area: { x: [-1600, 1600], z: [-2400, -500], y: [220, 520] }, seed: 41 });
    lake.scene.add(lClouds.group);
    lake.resize(W * dpr, H * dpr);
    return lake;
  }));
  // A phone gives the lake back a little after coming home; going again builds it
  // afresh. What it shares with Mumbai goes back on the chip when next drawn.
  let freeing = 0;
  const freeLake = () => {
    if (!lake || dir.busy || dir.id === 'lake' || world === 'lake') return;
    lake.scene.traverse((o) => {
      o.geometry?.dispose();
      if (o.isInstancedMesh) o.dispose(); // its per-copy places and colours
      for (const m of [o.material ?? []].flat()) {
        for (const v of [...Object.values(m), ...Object.values(m.uniforms ?? {}).map((u) => u?.value)]) if (v?.isTexture) v.dispose();
        m.dispose();
      }
    });
    lake.water.mesh.dispose(); // the mirror's own target
    lake = lClouds = lakeLoading = null;
  };
  let world = 'mumbai';
  const scene = () => (world === 'lake' ? lake.scene : mumbai.scene);

  /**
   * Gets a world's shaders ready before it is drawn, a few at a time: compiled
   * for the screen and for the water's mirror (whose target changes the shader),
   * each only where it is seen, linked off the main thread where the browser
   * can, then read back once. Gives up waiting after `secs`: a lost context may
   * never say it is done, and what is missing compiles on first use.
   */
  const drawn = (of) => {
    const list = [];
    of.scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.material.visible) list.push(o); });
    return list;
  };
  async function prepare(of, secs) {
    const mirror = of.water.mesh;
    for (const o of drawn(of)) {
      for (const [target, eye] of [[mirror.getRenderTarget(), mirror.camera], [null, camera]]) {
        if (!o.layers.test(eye.layers) || (target && o === mirror)) continue;
        renderer.setRenderTarget(target);
        renderer.compile(o, camera, of.scene);
        renderer.setRenderTarget(null);
        await breathe();
      }
    }
    const until = performance.now() + secs * 1000;
    while (renderer.info.programs.some((p) => !p.isReady()) && performance.now() < until) await new Promise((r) => setTimeout(r, 10));
    for (const p of [...renderer.info.programs]) { p.getUniforms(); await breathe(); }
  }

  // ── Weather and the clock ──
  let weather = weatherFrom(null, overrides.weather);
  const t0 = performance.now(), d0 = startDate(overrides);
  const dateNow = () => new Date(d0.getTime() + (performance.now() - t0));
  const lakeDate = () => {
    const ist = new Date(dateNow().getTime() + 5.5 * 3600e3);
    return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate(), 8, 40) - 5.5 * 3600e3);
  };
  let sky0 = astro(dateNow(), MUMBAI), skyL = astro(lakeDate(), HIMALAYA), lastAstro = 0;
  let flash = 0, nextFlash = 4, time = 0;

  // ── Camera moves ──
  let move = null; // { from, to, t, dur }; to.then: where it drifts on to
  const goTo = (to, dur = 1.9) => {
    if (!to) return;
    const from = { pos: camera.position.clone(), target: lookTarget.clone(), fov: view.fov, sx: view.sx, sy: view.sy };
    move = { from, to, t: 0, dur: reduced ? 0 : dur, ease: easeInOut };
  };
  const drift = (t) => t * t * (3 - 2 * t);
  const resolveTarget = (t) => (t === 'satellite' ? mumbai.satellite() : t);
  const shotView = (w, id, shot) => {
    const s0 = (w === 'lake' ? lake.shots : mumbai.shots)[id]?.[shot];
    if (!s0) return null;
    const narrow = W / H < 1.12;
    // A shot may aim elsewhere on a narrow screen, where less fits side by side.
    const s = narrow && s0.narrow ? { ...s0, ...s0.narrow } : s0;
    // Leave the story panel its corner: the subject sits right of centre on wide screens, high on narrow ones.
    // A phone on its side gives the panel a whole column, so the subject moves further over.
    return { pos: s.pos.clone(), target: s.target, fov: narrow ? Math.min(70, s.fov * 1.45) : s.fov, sx: narrow ? 0 : H < 500 ? 0.42 : 0.2, sy: narrow ? 0.3 : H < 500 ? -0.06 : 0.06, then: s.then };
  };

  // ── Story director ──
  const dir = { id: null, shot: null, t: 0, busy: false };
  let veilA = 0, veilTo = 0, veilRate = 2;
  const setVeil = (to, secs) => { veilTo = to; veilRate = reduced ? 20 : 1 / Math.max(0.05, secs); };
  const wait = (s) => new Promise((r) => setTimeout(r, reduced ? 60 : s * 1000));

  // The first frames of a world put away for a while are slow as the GPU takes it back up.
  // Hold the cloud until three have really been drawn, a second and a half at most.
  const settled = async () => {
    const from = frames;
    for (let i = 0; frames - from < 4 && i < 30 && !document.hidden; i++) await wait(0.05);
  };

  async function toLake(shot) {
    dir.busy = true;
    // Fly at the mountain: the lens narrows on the summit and the cloud closes in.
    goTo({ pos: camera.position.clone(), target: mumbai.summit.clone(), fov: 5, sx: 0, sy: 0 }, 1.4);
    // The peak swells first; then the cloud closes over it.
    await wait(0.55);
    setVeil(1, 0.8);
    await wait(0.75);
    // The cut must not show through: a busy main thread slows the cloud, so wait for it to close.
    for (let i = 0; veilA < 1 && i < 40; i++) await wait(0.05);
    await loadLake();
    lake.story.prepare(shot);
    // Behind the cloud: the sky moves over and every lake shader links off the main thread,
    // so the cloud clears on a moving picture instead of a stalled one.
    lake.scene.add(sky.group);
    try { await prepare(lake, 4); } catch { /* compiles on first use instead */ }
    world = 'lake';
    lake.story.reset();
    const a = lake.ARRIVE;
    move = null;
    Object.assign(view, { pos: a.pos.clone(), target: a.target.clone(), fov: a.fov, sx: 0, sy: 0 });
    applyView(view);
    await settled();
    setVeil(0, 1.1);
    goTo(shotView('lake', 'lake', shot), 2.8);
    dir.busy = false;
  }
  async function toMumbai() {
    dir.busy = true;
    setVeil(1, 0.6);
    goTo({ pos: camera.position.clone().add(new THREE.Vector3(0, 30, 40)), target: lookTarget.clone(), fov: view.fov + 6, sx: 0, sy: 0 }, 0.7);
    await wait(0.6);
    for (let i = 0; veilA < 1 && i < 40; i++) await wait(0.05);
    world = 'mumbai';
    mumbai.scene.add(sky.group);
    move = null;
    Object.assign(view, { pos: new THREE.Vector3(0, 1, 0), target: mumbai.summit.clone(), fov: 6, sx: 0, sy: 0 });
    applyView(view);
    await settled();
    setVeil(0, 0.9);
    goTo(homeOf(), 2);
    dir.busy = false;
  }

  /** Show a story's beat (id and shot from lib/content.js), or go home with id null. */
  async function story(id, shot) {
    while (dir.busy) await wait(0.05);
    clearTimeout(freeing);
    const was = dir.id;
    if (was && was !== id) (was === 'lake' ? lake?.story : mumbai.story)?.reset();
    dir.id = id; dir.shot = shot; dir.t = 0;
    wake();
    if (!id) {
      if (world === 'lake') await toMumbai();
      else goTo(homeOf(), 1.8);
      mumbai.story.reset();
    } else if (id === 'lake') {
      if (world !== 'lake') await toLake(shot);
      else { lake.story.prepare(shot); goTo(shotView('lake', id, shot)); }
    } else {
      if (world === 'lake') await toMumbai();
      goTo(shotView('mumbai', id, shot));
    }
    if (tier !== 'high' && id !== 'lake') freeing = setTimeout(freeLake, 20000);
    wake();
  }

  // ── Markers ──
  let markers = new Map();
  const meta = host.parentElement.querySelector('.hero-meta');
  const measure = () => (meta ? meta.offsetTop + meta.offsetHeight + (meta.offsetParent?.offsetTop ?? 0) : 0);
  let metaEnd = measure();
  const _v = new THREE.Vector3();
  const placeMarkers = () => {
    // On a narrow screen the satellite flies level with the logo and the buttons:
    // its marker keeps to the clear strip just under them (padding, 44px of button, half a label).
    // On a wide one nothing goes over the lines of text at the top.
    const top = W / H < 1.12 ? Math.max(14, W * 0.022) + 44 + 18 : metaEnd + 16;
    for (const [id, el] of markers) {
      const p = world === 'mumbai' && !dir.id ? mumbai.anchors[id]?.() : null;
      let on = false;
      if (p) {
        _v.copy(p).project(camera);
        on = _v.z < 1 && Math.abs(_v.x) < 0.96 && _v.y < 0.94 && _v.y > -0.9;
        if (on) {
          const x = Math.round(((_v.x + 1) / 2) * W), y = Math.round(Math.max(top, ((1 - _v.y) / 2) * H));
          if (el._x !== x || el._y !== y) {
            el.style.transform = `translate3d(${x}px, ${y}px, 0)`; el._x = x; el._y = y;
            el.toggleAttribute('data-flip', x > W * 0.66);
          }
        }
      }
      if (el._on !== on) { el.toggleAttribute('data-off', !on); el._on = on; }
    }
  };

  // ── Labels ──: each names a point in the world and keeps beside it.
  let notes = [];
  const placeNotes = () => {
    if (!notes.length) return;
    const at = (world === 'lake' ? lake.points : mumbai.points);
    const taken = []; // the boxes placed so far this frame
    // On a phone held sideways the story panel has the left column (hero.css): names keep right of it.
    const edge = W / H >= 1.12 && H < 500 ? Math.min(W * 0.48, 336) + 12 : 8;
    for (const el of notes) {
      const p = dir.busy ? null : at[el.dataset.at]?.();
      const on = !!p && (_v.copy(p).project(camera), _v.z < 1 && Math.abs(_v.x) < 1.05 && Math.abs(_v.y) < 1.05);
      if (!on) { if (el._on !== false) { el.toggleAttribute('data-off', true); el._on = false; } continue; }
      if (!el._w) { el._w = el.offsetWidth; el._h = el.lastElementChild.offsetHeight + 4; el._l = el.dataset.side === 'left'; el._step = 0; el._dy = null; }
      let x = ((_v.x + 1) / 2) * W, left = el._l;
      const y = ((1 - _v.y) / 2) * H;
      // A label stays on its side until it no longer fits there, so it cannot
      // flicker while the camera or a boat drifts across a threshold.
      // Never off the screen: a label with no room on its side takes the other.
      // With no room on either, it reads towards the middle, with some slack before it turns.
      const fits = (l) => (l ? x - el._w >= edge : x + el._w <= W - 8);
      if (!fits(left)) left = fits(!left) ? !left : x > W * (left ? 0.45 : 0.55);
      // Sideways, a name with no room clear of the panel stays off; the caption
      // says it anyway. It needs a few pixels to spare to come back.
      const spare = el._on ? 0 : 6;
      const shown = edge === 8 || (left ? x - el._w >= edge + spare : x >= edge - 24 + spare && x + el._w <= W - 8 - spare);
      if (el._on !== shown) { el.toggleAttribute('data-off', !shown); el._on = shown; }
      if (!shown) { el._dy = null; continue; }
      // Two names never lie on each other: the later one takes its other side, or steps clear.
      const from = (l) => (l ? x - el._w : x);
      // One already stepped aside waits for a few clear pixels before it comes back.
      const slack = el._step ? 6 : 0;
      const under = (l, at = y) => taken.find((t) => from(l) < t.x + t.w && from(l) + el._w > t.x && Math.abs(at - t.y) < (el._h + t.h) / 2 + slack);
      let hit = under(left);
      if (hit) {
        const there = from(!left);
        if (there >= edge && there + el._w <= W - 8 && !under(!left)) { left = !left; hit = null; }
      }
      el._step = hit ? el._step || (y < hit.y ? -1 : 1) : 0;
      // Past every name in the way, not only the first.
      let to = y;
      for (let t = hit, i = 0; t && i < 4; i++, t = under(left, to)) to = t.y + el._step * ((el._h + t.h) / 2 + slack);
      const dy = to - y;
      // The step is eased, not jumped. With one frame to draw, it goes straight there.
      el._dy = el._dy === null || !running || reduced ? dy : el._dy + (dy - el._dy) * 0.18;
      el.toggleAttribute('data-left', left);
      el._l = left;
      x = from(left);
      taken.push({ x, y: y + dy, w: el._w, h: el._h });
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${(y + el._dy).toFixed(1)}px, 0)`;
    }
  };

  // ── Picking with the pointer ──
  const ray = new THREE.Raycaster();
  ray.layers.set(mumbai.PICK);
  const ndc = new THREE.Vector2();
  const pick = (clientX, clientY) => {
    if (world !== 'mumbai' || dir.id) return null;
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(mumbai.pickers, false).filter((h) => h.object.userData.id !== 'satellite' || mumbai.anchors.satellite());
    return hits[0]?.object.userData.id ?? null;
  };
  let hovered = null;
  const hero = canvas.closest('.hero') ?? host;
  const interactive = (t) => t.closest?.('a, button, input, textarea, .hs-story');
  const onMove = (e) => {
    if (e.pointerType === 'touch') return;
    const id = interactive(e.target) ? null : pick(e.clientX, e.clientY);
    if (id !== hovered) { hovered = id; hero.style.cursor = id ? 'pointer' : ''; onHover?.(id); }
  };
  const onClick = (e) => {
    if (interactive(e.target)) return;
    const id = pick(e.clientX, e.clientY);
    if (id) onPick?.(id);
  };
  const onLeave = () => { if (hovered) { hovered = null; hero.style.cursor = ''; onHover?.(null); } };
  hero.addEventListener('pointermove', onMove, { passive: true });
  hero.addEventListener('click', onClick);
  hero.addEventListener('pointerleave', onLeave);

  // ── A frame ──
  const _sunC = new THREE.Color(), _moonC = new THREE.Color('#9fb3d6'), THIN_AIR = new THREE.Color(0.72, 0.84, 1.08);
  const lakePal = (alt) => {
    // Thinner air at 5,000 m: a deeper sky and a cleaner horizon.
    const p = palette(alt, 0.18, 0);
    p.zenith.multiply(THIN_AIR);
    p.horizon.lerp(p.zenith, 0.12);
    p.fog = p.horizon.clone();
    return p;
  };
  function tick(dt) {
    time += dt;
    // The sky moves slowly: recompute every few seconds.
    if (lastAstro === 0 || time - lastAstro > 5) { sky0 = astro(dateNow(), MUMBAI); skyL = astro(lakeDate(), HIMALAYA); lastAstro = time || 1e-3; }
    // Lightning, in a thunderstorm: a flicker every few seconds.
    if (weather.storm && !reduced) {
      nextFlash -= dt;
      if (nextFlash < 0) { flash = 1; nextFlash = 5 + Math.random() * 12; }
      flash = Math.max(0, flash - dt * (flash > 0.5 ? 5 : 2.2));
    } else flash = 0;

    const inLake = world === 'lake';
    const a = inLake ? skyL : sky0;
    const cloud = inLake ? 0.22 : weather.cloud, rain = inLake ? 0 : weather.rain;
    const pal = inLake ? lakePal(a.sunAlt) : palette(a.sunAlt, cloud, rain);
    const moonUp = clamp01(a.moonDir.y * 10);
    const moonLight = a.moonFrac * moonUp * (1 - cloud * 0.85) * pal.night;
    // One owner of the light: the sun until it has set, then the moon fading in.
    const useSun = a.sunAlt > -3;
    const lightDir = useSun ? a.sunDir : a.moonDir;
    const lightColor = useSun ? _sunC.copy(pal.sun) : _moonC;
    const lightI = useSun ? Math.max(0, pal.sunI) : moonLight * 0.22 * clamp01((-3 - a.sunAlt) / 5);
    const lightsOn = clamp01((4 - a.sunAlt) / 6);
    const env = {
      pal, sunDir: a.sunDir, moonDir: a.moonDir, moonLight, lightDir, lightColor, lightI, lightsOn,
      time, dt, cloud, rain, flash, camera, px: dpr, wind: weather.wind, waves: weather.waves,
      fog: inLake ? lake.story.fog : weather.fog, tide: inLake ? 0 : weather.tide,
    };

    if (move) {
      move.t += dt;
      const k = move.dur ? move.ease(clamp01(move.t / move.dur)) : 1;
      const { from, to } = move;
      view.pos.lerpVectors(from.pos, to.pos, k);
      view.target.lerpVectors(resolveTarget(from.target), resolveTarget(to.target), k);
      view.fov = THREE.MathUtils.lerp(from.fov, to.fov, k);
      view.sx = THREE.MathUtils.lerp(from.sx, to.sx, k);
      view.sy = THREE.MathUtils.lerp(from.sy, to.sy, k);
      if (k >= 1) {
        // Arrived: drift on, slowly, so a long caption never sits over a still.
        const d = reduced ? null : to.then;
        move = d ? { from: to, to: { ...to, pos: d.pos, target: d.target ?? to.target, then: null }, t: 0, dur: d.over, ease: drift } : null;
      }
    } else if (dir.id === 'satellite' && !inLake) {
      const s = shotView('mumbai', 'satellite', dir.shot);
      if (s?.target === 'satellite') view.target.copy(mumbai.satellite());
    }
    applyView(view);

    sky.update({ sunDir: a.sunDir, moonDir: a.moonDir, pal, cloud, time, camera, flash, starScale: dpr * (inLake ? 1.25 : 1), moonFrac: a.moonFrac });
    if (inLake) {
      lake.update(env);
      lClouds.update({ pal, sunDir: a.sunDir, cloud, wind: 6, camera, dt });
      if (dir.id === 'lake') lake.story.update('lake', dir.shot, dir.t, dt);
    } else {
      mumbai.update(env);
      mClouds.update({ pal, sunDir: a.sunDir, cloud, rain, wind: weather.wind, camera, flash, dt });
      if (dir.id && dir.id !== 'lake') mumbai.story.update(dir.id, dir.shot, dir.t, { camera, dt });
    }
    dir.t += dt;

    if (veilA !== veilTo) {
      veilA = veilA < veilTo ? Math.min(veilTo, veilA + dt * veilRate) : Math.max(veilTo, veilA - dt * veilRate);
      if (veil) veil.style.opacity = veilA.toFixed(3);
    }
  }

  // ── The loop: paused off screen and in hidden tabs; a still frame under reduced motion ──
  let raf = 0, running = false, linked = false, last = 0, onScreen = true, frames = 0, slow = 0, readyFired = false;
  // At rest the scene only drifts: a phone saves its battery at 30 frames a second.
  // Anything that moves the camera runs as fast as the screen.
  const restGap = tier === 'high' ? IDLE_GAP : 1000 / 31;
  const late = tier === 'high' ? 26 : 42;
  const pace = gpuPace(renderer.getContext());
  const render = () => {
    renderer.render(scene(), camera);
    placeMarkers();
    placeNotes();
    if (!readyFired) { readyFired = true; onReady?.(); }
  };
  const frame = (now) => {
    raf = 0;
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const gap = now - last;
    const calm = !move && !dir.id && !dir.busy && veilA === veilTo;
    if ((last && calm && gap < restGap) || !pace.ready()) return;
    const dt = last ? Math.min(0.1, gap / 1000) : 1 / 60;
    last = now;
    tick(dt);
    render();
    pace.sent();
    // Too slow at this pixel density: step it down.
    // Not on a trip between worlds, where loading makes any frame slow.
    if (++frames > 20 && !dir.busy && veilA === 0) {
      slow = slow * 0.95 + (gap > late ? 0.05 : 0);
      if (slow > 0.5 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); renderer.setPixelRatio(dpr); resize(); slow = 0; frames = 0; }
    }
    if (!shouldRun()) wake();
  };
  // Under reduced motion the view holds still, except while a story plays.
  const shouldRun = () => onScreen && !document.hidden && (!reduced || !!dir.id || !!move || veilA !== veilTo || world === 'lake');
  function wake() {
    if (!linked) return; // a frame before the shaders are ready makes the page wait for all of them
    if (shouldRun()) {
      if (!running) { running = true; last = 0; raf = requestAnimationFrame(frame); }
    } else {
      running = false; cancelAnimationFrame(raf); raf = 0;
      if (onScreen) { tick(0); render(); }
    }
  }
  const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; wake(); }, { threshold: 0 });
  io.observe(canvas);
  // A phone holds one 3D scene at a time: out of sight, this one leaves the graphics chip
  // to the desk. Scrolled back to, the hero shows its picture until the scene is on again.
  const chip = tier === 'high' ? null : renderer.getContext().getExtension('WEBGL_lose_context');
  let away = 0, gone = false;
  const far = new IntersectionObserver(([e]) => {
    clearTimeout(away);
    if (!e.isIntersecting) away = setTimeout(() => { if (linked && !gone) { gone = true; chip.loseContext(); } }, 900);
    else if (gone) { gone = false; chip.restoreContext(); }
  }, { rootMargin: '-2px 0px' });
  if (chip) far.observe(canvas);
  const onVis = () => wake();
  document.addEventListener('visibilitychange', onVis);

  // Short of memory, a phone takes the graphics chip away. Stop, say so, and pick up
  // again if it comes back (three.js puts everything on it afresh).
  const onGone = () => { linked = false; running = false; cancelAnimationFrame(raf); raf = 0; move = null; onLost?.(); };
  const onBack = () => { linked = true; readyFired = false; wake(); };
  canvas.addEventListener('webglcontextlost', onGone);
  canvas.addEventListener('webglcontextrestored', onBack);

  function resize() {
    metaEnd = measure();
    W = Math.max(1, host.clientWidth); H = Math.max(1, host.clientHeight);
    renderer.setSize(W, H, false);
    sizeWorlds();
    if (!dir.id && !move && world === 'mumbai') Object.assign(view, homeOf());
    applyView(view);
    if (linked) { tick(0); render(); } // resizing cleared the canvas: never show it empty
  }
  // It reports once on observing, too: resizing then drew a frame before the shaders below
  // were ready, and the page stood still while they all linked at once.
  const ro = new ResizeObserver(() => { if (host.clientWidth !== W || host.clientHeight !== H) resize(); });
  ro.observe(host);

  // Before the first frame: every shader, every texture, then each thing drawn
  // once by itself, so that frame finds it all on the graphics chip already.
  tick(1 / 60);
  const parts = drawn(mumbai).filter((o) => o.visible);
  try {
    await prepare(mumbai, 6);
    for (const t of [...mClouds.textures, mumbai.water.uniforms.tNormal.value]) { renderer.initTexture(t); await breathe(); }
    parts.forEach((o) => { o.visible = false; });
    for (const o of parts) { o.visible = true; renderer.render(mumbai.scene, camera); o.visible = false; await breathe(); }
  } catch { /* gets ready on first use instead */ }
  parts.forEach((o) => { o.visible = true; });
  linked = true;
  render();
  // Where each missing cable runs, as fractions of the picture (scripts/hero-stills.mjs).
  if (overrides.still) {
    const on = (p) => { _v.copy(p).project(camera); return [(_v.x + 1) / 2, (1 - _v.y) / 2]; };
    window.__heroCables = mumbai.loose.map((c) => [c.i, ...on(c.a), ...on(c.b)]);
  }
  wake();

  return {
    setWeather(data) { weather = weatherFrom(data, overrides.weather); if (!running) { tick(0); render(); } },
    setMarkers(map) { markers = map; placeMarkers(); },
    story,
    tamper(kind) { lake?.story.tamper(kind); },
    /** The labels of the beat on screen: elements naming a point of the world in data-at. */
    setNotes(els) { notes = els; notes.forEach((el) => { el._w = 0; }); if (!running) render(); },
    destroy() {
      clearTimeout(freeing);
      running = false; cancelAnimationFrame(raf);
      clearTimeout(away);
      io.disconnect(); far.disconnect(); ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      canvas.removeEventListener('webglcontextlost', onGone);
      canvas.removeEventListener('webglcontextrestored', onBack);
      hero.removeEventListener('pointermove', onMove);
      hero.removeEventListener('click', onClick);
      hero.removeEventListener('pointerleave', onLeave);
      hero.style.cursor = '';
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
