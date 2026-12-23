// The site's mark: two contour lines around a summit, the same survey-map
// drawing as the hero field and the buoy figure. app/icon.svg is this, on a tile.
export default function Mark({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M4.6 17.4C4.2 11 9.6 5.6 16.6 5.9 23.4 6.2 27.8 10.4 27.2 16.4 26.6 22.6 21.4 26.4 15.4 26 9.2 25.6 5 22.8 4.6 17.4Z" stroke="currentColor" strokeOpacity=".5" strokeWidth="2" />
      <path d="M10.2 17C10 13.4 12.9 11 16.5 11.2 20.1 11.4 22.3 13.7 21.9 16.9 21.5 20 19.1 21.6 16 21.4 12.8 21.2 10.4 19.9 10.2 17Z" stroke="currentColor" strokeWidth="2" />
      <circle cx="16.1" cy="16.3" r="2.3" fill="var(--accent, #5CC8C4)" />
    </svg>
  );
}
