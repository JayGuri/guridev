// Keeps a WebGL scene from outrunning the graphics chip.
//
// requestAnimationFrame says the page is ready for a frame, not that the GPU
// has drawn the last one. On a slow chip the undrawn frames queue up out of
// sight (the frame timer still reads a steady 16.7 ms) until the browser stops
// everything, for seconds, to drain them. A fence after each frame tells when
// it is really drawn; with two outstanding, the scene skips its turn.

const MAX = 2; // one would lock the rate to 60 or 30, nothing in between

// The least time (ms) between frames of a scene that only drifts: at 144 Hz it
// draws every second one; 60, 75 and 90 Hz are untouched (a 90 Hz frame is
// 11.1 ms, so the line is kept a little under it).
export const IDLE_GAP = 10;

/**
 * @param {WebGL2RenderingContext} gl
 * @returns {{ ready(): boolean, sent(): void }} ask ready() before drawing a frame, call sent() after it
 */
export function gpuPace(gl) {
  const fences = [];
  return {
    ready() {
      while (fences.length) {
        const [sync, at] = fences[0];
        // A lost context never signals: after a second, stop waiting for it. (Back again, it
        // does not know its old fences.)
        if (!gl.isSync(sync)) { fences.shift(); continue; }
        if (gl.getSyncParameter(sync, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - at < 1000) break;
        gl.deleteSync(sync);
        fences.shift();
      }
      return fences.length < MAX;
    },
    sent() {
      fences.push([gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), performance.now()]);
      gl.flush();
    },
  };
}
