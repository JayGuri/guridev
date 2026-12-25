// Photographs made of dots: what the globe (InfiniteMenu.jsx) and the viewer
// (Lightbox.jsx) share, and the viewer's own scene, `createFlight`.
//
// No dot is stored anywhere. The graphics chip works each one out from its
// number: where it sits in the picture, its colour there, and where it drifts.
// The places follow the R2 sequence, which fills a picture evenly however many
// are drawn, so more or fewer dots only makes it finer or coarser.

import depthSheet from '@/lib/photos.depth.json';

export const DEPTH_URL = '/photos/depth.webp';
const depthOrder = new Map(depthSheet.ids.map((id, i) => [id, i]));
// Where a photo's depth is on the sheet: left, top, size, and 0 if it has none.
export function depthCell(id) {
  const i = depthOrder.get(id);
  const { cells } = depthSheet;
  return i === undefined ? [0, 0, 0, 0] : [(i % cells) / cells, Math.floor(i / cells) / cells, 1 / cells, 1];
}

export const DUST_GLSL = `
vec2 spot(uint i) { return vec2(uvec2(i * 3242174889u, i * 2447445414u)) / 4294967296.0; }
vec3 dice(uint i) {
  uvec3 v = uvec3(i, i ^ 0x9E3779B9u, i + 77u) * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return vec3(v) / 4294967295.0;
}
vec3 swirl(vec3 p, float t) {
  return 0.5 * vec3(
    sin(p.y * 2.1 + t) + cos(p.z * 1.7 - t * 0.8),
    sin(p.z * 1.9 + t * 1.1) + cos(p.x * 2.3 - t * 0.7),
    sin(p.x * 1.8 - t * 0.9) + cos(p.y * 2.2 + t * 0.6));
}
// Half a texel in from the cell's edge, so no photo picks up its neighbour's depth.
float depthAt(sampler2D sheet, vec4 cell, vec2 uv) {
  return cell.w < 0.5 ? 0.5 : textureLod(sheet, cell.xy + clamp(uv, 0.005, 0.995) * cell.z, 0.0).r;
}`;

export function makeProgram(gl, vertex, fragment) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader); // goes with the program
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  const uniforms = {};
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(program, i);
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  return { program, uniforms };
}

export function pictureTexture(gl, unit, image) {
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
  for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR);
  // Mid grey until there is a picture: flat, for a depth sheet.
  if (image) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
  return texture;
}

export async function loadPicture(src) {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.src = src;
  await image.decode();
  return image;
}

// ── The flight: one picture's dots become another's ─────────────────────────
const VERTEX = `#version 300 es
precision highp float;
uniform vec4 uA, uB;         // middle and size, in CSS pixels
uniform vec4 uShow;          // half the part that shows: of A, then of B
uniform vec4 uDepthA, uDepthB;
uniform vec2 uView;
uniform float uGo, uTime, uDot, uEdge;
uniform sampler2D uFrom, uTo, uDepth;
out vec4 vColor;
out float vAir;
${DUST_GLSL}
float within(vec2 d, vec2 half_) { return step(abs(d.x), half_.x + 0.5) * step(abs(d.y), half_.y + 0.5); }

void main() {
  uint id = uint(gl_VertexID);
  vec2 uv = spot(id);
  vec3 h = dice(id);
  // Not all at once: a front crosses the picture, ragged at the edge.
  float t = clamp((uGo - 0.4 * (0.5 * uv.x + 0.5 * h.x)) / 0.6, 0.0, 1.0);
  t = t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
  float air = sin(3.14159265 * t);
  // Half a dot short of the edge, so a landed picture has a clean outline.
  vec2 a = (uv - 0.5) * (uA.zw - uEdge), b = (uv - 0.5) * (uB.zw - uEdge);
  vec2 pos = mix(uA.xy + a, uB.xy + b, t);
  float near = mix(depthAt(uDepth, uDepthA, uv), depthAt(uDepth, uDepthB, uv), t);
  vec2 middle = mix(uA.xy, uB.xy, t);
  pos = middle + (pos - middle) * (1.0 + air * (near - 0.35) * 0.4);
  pos += swirl(vec3(pos / 240.0, h.y * 1.5), uTime * 1.3).xy * air * (26.0 + 170.0 * h.z * h.z * h.z);
  gl_Position = vec4(pos.x / uView.x * 2.0 - 1.0, 1.0 - pos.y / uView.y * 2.0, 0.0, 1.0);
  gl_PointSize = uDot * mix(1.9, 0.8 + 0.7 * h.z, air);
  vec3 color = mix(textureLod(uFrom, uv, 0.0).rgb, textureLod(uTo, uv, 0.0).rgb, smoothstep(0.25, 0.75, t));
  float alpha = mix(within(a, uShow.xy), within(b, uShow.zw), smoothstep(0.1, 0.9, t));
  vColor = vec4(color, alpha);
  vAir = air;
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec4 vColor;
in float vAir;
out vec4 outColor;
void main() {
  // Round in the air; square when they land, so no gaps are left between them.
  float d = length(gl_PointCoord * 2.0 - 1.0);
  float a = vColor.a * (1.0 - smoothstep(0.75, 1.0, d * mix(0.5, 1.0, min(1.0, vAir * 3.0))));
  if (a < 0.01) discard;
  outColor = vec4(vColor.rgb * a, a);
}`;

const MOST = 170_000;

/**
 * A see-through canvas over the whole window, in `host`.
 * A place is { rect: DOMRect-like, aspect, depth: depthCell(id) }; the picture
 * covers its rect, as object-fit: cover does.
 * @returns {null | { fly(image, from, to, ms): Promise<boolean>, dispose(): void }}
 *   fly resolves true on landing, false if another flight took over.
 */
export function createFlight(host) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  const made = gl && makeProgram(gl, VERTEX, FRAGMENT);
  if (!made) return null;
  host.append(canvas);
  const { program, uniforms: u } = made;
  const vao = gl.createVertexArray();
  const depth = pictureTexture(gl, 2);
  loadPicture(DEPTH_URL).then((image) => {
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, depth);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  }, () => {}); // flat, then

  let raf = 0;
  let shown = null; // the picture the dots last made
  let fading = null; // the one they came from
  let go = 1;
  let settle = null;
  const wipe = () => { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); };
  // The landed dots stay drawn, under the photo; stretched, they would show around it.
  const resized = () => { if (!raf) wipe(); };
  window.addEventListener('resize', resized);
  const stop = (landed) => { cancelAnimationFrame(raf); raf = 0; settle?.(landed); settle = null; };

  return {
    fly(image, from, to, ms) {
      // Cut short, the next flight starts as scattered as this one was.
      const start = raf ? Math.min(go, 1 - go) : 0;
      stop(false);
      const next = pictureTexture(gl, 1, image);
      gl.deleteTexture(fading);
      const old = shown ?? next;
      shown = next;
      fading = old === next ? null : old;

      const [w, h] = [host.clientWidth, host.clientHeight]; // not the window's: that counts the scrollbar
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      const place = ({ rect, aspect }) => {
        const width = Math.max(rect.width, rect.height * aspect);
        return [rect.left + rect.width / 2, rect.top + rect.height / 2, width, width / aspect];
      };
      const [a, b] = [place(from), place(to)];
      const area = Math.max(a[2] * a[3], b[2] * b[3]);
      const count = Math.round(Math.min(MOST, area / 3.4));
      gl.uniform4fv(u.uA, a);
      gl.uniform4fv(u.uB, b);
      gl.uniform4f(u.uShow, from.rect.width / 2, from.rect.height / 2, to.rect.width / 2, to.rect.height / 2);
      gl.uniform4fv(u.uDepthA, from.depth);
      gl.uniform4fv(u.uDepthB, to.depth);
      gl.uniform2f(u.uView, w, h);
      gl.uniform1i(u.uFrom, 0);
      gl.uniform1i(u.uTo, 1);
      gl.uniform1i(u.uDepth, 2);

      return new Promise((resolve) => {
        settle = resolve;
        let begun = 0;
        const frame = (now) => {
          begun ||= now;
          go = Math.min(1, start + (now - begun) / ms);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, old);
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, next);
          gl.activeTexture(gl.TEXTURE2);
          gl.bindTexture(gl.TEXTURE_2D, depth);
          gl.uniform1f(u.uGo, go);
          gl.uniform1f(u.uTime, (now - begun) / 1000);
          // As far apart as the dots are where they are now, so a small picture is not a blot.
          const size = a[2] * a[3] * (1 - go) + b[2] * b[3] * go;
          const gap = Math.sqrt(size / count);
          gl.uniform1f(u.uDot, gap * dpr);
          gl.uniform1f(u.uEdge, gap * 1.9);
          wipe();
          gl.drawArrays(gl.POINTS, 0, count);
          if (go < 1) { raf = requestAnimationFrame(frame); return; }
          stop(true);
        };
        raf = requestAnimationFrame(frame);
      });
    },
    dispose() {
      stop(false);
      window.removeEventListener('resize', resized);
      canvas.remove();
      gl.getExtension('WEBGL_lose_context')?.loseContext(); // frees everything it held
    },
  };
}
