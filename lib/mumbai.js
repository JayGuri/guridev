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

/**
 * The hero's opening picture for a moment: one of eight skies by the height of
 * the sun over Mumbai (within a degree or so), before noon and after it.
 * Kept to plain old syntax: it is also the head script below, as text.
 */
export function heroSky(now) {
  var r = Math.PI / 180, t = now / 864e5 + 5.5 / 24, h = (t % 1) * 24;
  var dec = -23.44 * Math.cos((2 * Math.PI * ((t % 365.2422) + 10)) / 365.2422) * r;
  // Solar noon is about 12:38 in Mumbai, which keeps the time of 82.5 east.
  var ha = (h - 12.64) * 15 * r, lat = 19.04 * r;
  var alt = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha)) / r;
  if (alt < -9) return 'night';
  if (alt > 25) return 'day';
  if (ha < 0) return alt < 3 ? 'dawn' : 'morning';
  return alt > 10 ? 'afternoon' : alt > 2.5 ? 'golden' : alt > -2.5 ? 'sunset' : 'dusk';
}

// Run in the head (app/layout.js) before first paint: names the CSS sky
// (components/hero/hero.css) and the hero's opening picture, and asks for that
// picture before anything else on the page (HeroStill.jsx). The header starts
// dark on the hero, as ClientWrapper keeps it from then on.
export const SKY_SCRIPT = `(function(){var s=(${heroSky.toString()})(Date.now()),e=document.documentElement,u='/photos/hero/'+s+(innerWidth/innerHeight<1.12?'-tall':'-wide')+'.webp';e.dataset.sky={night:'night',dawn:'dawn',golden:'dusk',sunset:'dusk',dusk:'dusk'}[s]||'day';e.style.setProperty('--hero-still','url('+u+')');if(location.pathname==='/'){e.dataset.band='dark';var l=document.createElement('link');l.rel='preload';l.as='image';l.href=u;l.fetchPriority='high';document.head.appendChild(l)}})()`;
