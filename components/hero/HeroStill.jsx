// What the hero shows at first paint: the scene itself, rendered beforehand at
// this height of the sun (scripts/hero-stills.mjs), with the Sea Link standing
// but not yet strung. While the live scene loads, the page puts the cables up,
// mast to deck, one pair at a time. All of it is CSS on elements the server
// sent, moved by the compositor: it needs no script and nothing can stall it.
// The picture is chosen by the head script (lib/mumbai.js, SKY_SCRIPT).

import CABLES from '@/lib/hero-cables.json';

// Height over width of each picture, as rendered.
const SHAPES = { wide: 1303 / 1920, tall: 900 / 430 };
const pct = (v) => `${(v / 10).toFixed(2)}%`;

export default function HeroStill() {
  return (
    <div className="hs-still" aria-hidden="true">
      {Object.entries(SHAPES).map(([shape, k]) => (
        <div key={shape} className={`hs-pic hs-pic--${shape}`}>
          {CABLES[shape].map(([i, ax, ay, bx, by], n) => {
            const dx = bx - ax, dy = (by - ay) * k;
            return (
              <i
                key={n}
                style={{ '--i': i, left: pct(ax), top: pct(ay), width: pct(Math.hypot(dx, dy)), rotate: `${((Math.atan2(dy, dx) * 180) / Math.PI).toFixed(2)}deg` }}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}
