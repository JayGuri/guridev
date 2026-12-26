// Can this browser draw the 3D scenes? Asked before their code is fetched, so
// one that cannot keeps the stills, with nothing downloaded and no errors.
let ok, asked;
export function hasWebGL2() {
  if (ok === undefined) {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      ok = Boolean(gl);
      gl?.getExtension('WEBGL_lose_context')?.loseContext(); // a phone allows only a few at once
    } catch { ok = false; }
  }
  return ok;
}

/** The likely answer, for a page still waking up: asking properly holds it up (below). */
export const maybeWebGL2 = () => ok ?? 'WebGL2RenderingContext' in window;

// The first context on a page waits for the browser to start its graphics
// process, a tenth of a second on a laptop with everything frozen. A worker
// opens one first and does that waiting; the page's own is then immediate.
const WARM = "try { new OffscreenCanvas(1, 1).getContext('webgl2') } catch {} postMessage(0)";
/** The real answer, without holding the page up. */
export function askWebGL2() {
  asked ??= new Promise((done) => {
    if (ok !== undefined || !maybeWebGL2()) { done(); return; }
    try {
      const url = URL.createObjectURL(new Blob([WARM], { type: 'text/javascript' }));
      const worker = new Worker(url);
      const end = () => { worker.terminate(); URL.revokeObjectURL(url); done(); };
      worker.onmessage = worker.onerror = end;
      setTimeout(end, 2000); // whatever happened to it, ask anyway
    } catch { done(); }
  }).then(hasWebGL2);
  return asked;
}
