// One abstract mark per project, drawn on a 240 grid. Colours come from screens.css
// (.m-line, .m-acc, .m-fill, .m-accfill) so they follow the screen accent.

function Cube() {
  const a = [30, 17], b = [-30, 17], c = [0, 34], O = [120, 16];
  const add = (p, u, k) => [p[0] + u[0] * k, p[1] + u[1] * k];
  // [origin, u, v, opacity of the lit top layer, opacity of the rest]
  const faces = [
    [O, a, b, 0.95, 0.95],
    [add(O, b, 3), a, c, 0.6, 0.13],
    [add(add(O, a, 3), b, 3), [30, -17], c, 0.36, 0.08],
  ];
  return faces.flatMap(([o, u, v, lit, rest], f) =>
    [0, 1, 2].flatMap((j) =>
      [0, 1, 2].map((i) => {
        const p = add(add(o, u, i), v, j);
        const pts = [p, add(p, u, 1), add(add(p, u, 1), v, 1), add(p, v, 1)];
        const top = f === 0 || j === 0;
        return (
          <polygon
            key={`${f}${i}${j}`}
            points={pts.map((q) => q.join(',')).join(' ')}
            className={top ? 'm-accfill m-gap' : 'm-fill m-gap'}
            fillOpacity={top ? lit : rest}
          />
        );
      }),
    ),
  );
}

// Nine fail-closed solver tracks around one verdict.
function Proof() {
  return (
    <>
      <circle cx="120" cy="120" r="96" className="m-acc" strokeWidth="10" strokeDasharray="52 15.02" strokeLinecap="butt" transform="rotate(-90 120 120)" />
      <circle cx="120" cy="120" r="66" className="m-line" />
      <path d="M90 122 l22 22 l40 -48" className="m-ink" strokeWidth="10" />
    </>
  );
}

// Three EEG-like traces; the dashed line is where drift is flagged.
function Wave() {
  const trace = (base, phase, from, to) => {
    const pts = [];
    for (let x = from; x <= to; x += 3) {
      const amp = x > 150 ? 22 : 9;
      const y = base + amp * (Math.sin(x * 0.19 + phase) * 0.6 + Math.sin(x * 0.47 + phase * 2) * 0.4);
      pts.push(`${x},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  };
  return (
    <>
      {[58, 120, 182].map((y, k) => (
        <g key={y}>
          <polyline points={trace(y, k * 1.7, 10, 150)} className="m-line" />
          <polyline points={trace(y, k * 1.7, 150, 230)} className="m-acc" />
        </g>
      ))}
      <path d="M150 14 V226" className="m-ink" strokeDasharray="3 9" />
    </>
  );
}

// A server, its clients, stale links dashed, one client it does not trust.
function Nodes() {
  const clients = [[120, 26], [200, 62], [214, 146], [160, 212], [70, 204], [24, 138], [46, 56]];
  return (
    <>
      {clients.map(([x, y], k) => (
        <path
          key={k}
          d={`M120 120 L${x} ${y}`}
          className={k === 2 ? 'm-warn' : 'm-line'}
          strokeDasharray={k === 2 ? '2 8' : k % 3 === 1 ? '10 7' : undefined}
        />
      ))}
      {clients.map(([x, y], k) => (
        <circle key={k} cx={x} cy={y} r={k === 2 ? 11 : 9} className={k === 2 ? 'm-warn m-hollow' : 'm-fill'} fillOpacity={k === 2 ? 1 : 0.55} />
      ))}
      <circle cx="120" cy="120" r="30" className="m-acc m-hollow" />
      <circle cx="120" cy="120" r="15" className="m-accfill" />
    </>
  );
}

// A globe, an orbit, a radar swath and the patch it found.
function Globe() {
  return (
    <>
      <circle cx="120" cy="126" r="86" className="m-line" />
      <ellipse cx="120" cy="126" rx="86" ry="30" className="m-line" />
      <ellipse cx="120" cy="126" rx="38" ry="86" className="m-line" />
      <path d="M120 126 L120 40 A86 86 0 0 1 194.5 83 Z" className="m-accfill" fillOpacity="0.28" />
      <path d="M120 126 L194.5 83" className="m-acc" />
      <ellipse cx="120" cy="126" rx="112" ry="44" className="m-line" strokeDasharray="3 9" transform="rotate(-30 120 126)" />
      <circle cx="217" cy="70" r="7" className="m-fill" />
      <circle cx="150" cy="84" r="7" className="m-accfill" />
      <circle cx="150" cy="84" r="15" className="m-acc" />
    </>
  );
}

// Evidence weighed inside a shield, and the verdict stamped on it.
function Shield() {
  return (
    <>
      <path d="M120 20 L198 50 V118 C198 168 164 202 120 220 C76 202 42 168 42 118 V50 Z" className="m-line" />
      {[84, 60, 72, 40].map((w, k) => (
        <rect key={k} x="76" y={78 + k * 24} width={w} height="9" rx="4.5" className="m-fill" fillOpacity="0.4" />
      ))}
      <circle cx="170" cy="172" r="36" className="m-acc m-hollow" strokeWidth="5" />
      <path d="M153 173 l12 12 l22 -26" className="m-acc" strokeWidth="7" />
    </>
  );
}

const MOTIFS = { cubepalm: Cube, mechanism: Proof, hunger: Wave, arfl: Nodes, ambrosia: Globe, aegis: Shield };

export default function Motif({ id }) {
  const Mark = MOTIFS[id];
  if (!Mark) return null;
  return (
    <svg className="scr-motif" viewBox="0 0 240 240" aria-hidden="true" focusable="false">
      <Mark />
    </svg>
  );
}
