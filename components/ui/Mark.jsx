// The site's mark: the cube, solved, standing on a corner. app/icon.svg is the same drawing
// (scripts/brand.mjs writes it, with the PNG icons and the share image).
const S = 4.9, C = [16, 16.2];
const at = (a, b, c) => `${(C[0] + (a - b) * 0.866 * S).toFixed(2)},${(C[1] + ((a + b) * 0.5 - c) * S).toFixed(2)}`;
// Each face as (i, j) to a point: the top, the left and the right.
const FACES = [
  ['#F4F6F2', (i, j) => at(i - 3, j - 3, 0)],
  ['#4FBF78', (i, j) => at(i - 3, 0, -j)],
  ['#E8463A', (i, j) => at(0, i - 3, -j)],
];
const G = 0.09;
export const MARK = [
  { fill: '#0B0F12', points: [at(-3, -3, 0), at(0, -3, 0), at(0, -3, -3), at(0, 0, -3), at(-3, 0, -3), at(-3, 0, 0)].join(' ') },
  ...FACES.flatMap(([fill, f]) => Array.from({ length: 9 }, (_, k) => {
    const i = k % 3, j = Math.floor(k / 3);
    return { fill, points: [f(i + G, j + G), f(i + 1 - G, j + G), f(i + 1 - G, j + 1 - G), f(i + G, j + 1 - G)].join(' ') };
  })),
];

export default function Mark({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      {MARK.map((p) => <polygon key={p.points} {...p} stroke={p.fill} strokeWidth={p.fill === '#0B0F12' ? 1 : 0} strokeLinejoin="round" />)}
    </svg>
  );
}
