// Mumbai time for the desk's light. India has one zone, UTC+5:30, and no DST.

/** Hours past midnight in Mumbai, 0 to 24, with a fraction. */
export function mumbaiHour(now = Date.now()) {
  return (((now / 3.6e6 + 5.5) % 24) + 24) % 24;
}

const ease = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 1 in daylight, 0 at night, easing over an hour at dawn (6 to 7) and dusk (18:15 to 19:15). */
export function daylight(h) {
  return ease(6, 7, h) * (1 - ease(18.25, 19.25, h));
}

/** "21:40" in Mumbai. */
export function mumbaiClock(now = Date.now()) {
  const h = mumbaiHour(now);
  const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
