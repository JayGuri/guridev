// Can this browser draw the 3D scenes? Asked before their code is fetched, so
// one that cannot keeps the stills, with nothing downloaded and no errors.
let ok;
export function hasWebGL2() {
  if (ok === undefined) {
    try { ok = Boolean(document.createElement('canvas').getContext('webgl2')); } catch { ok = false; }
  }
  return ok;
}
