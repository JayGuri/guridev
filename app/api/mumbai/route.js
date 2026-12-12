// Mumbai's weather and tide for the hero's sea, from Open-Meteo (free, no key).
// Fetched here at most every 15 minutes and served from the cache, so a
// visitor's browser never calls a third party and the scene never waits on
// one. If Open-Meteo is down the scene gets { ok: false } and draws a clear sky.

export const revalidate = 900;

const AT = 'latitude=19.04&longitude=72.82&timezone=UTC';
const FORECAST = `https://api.open-meteo.com/v1/forecast?${AT}&current=temperature_2m,weather_code,cloud_cover,precipitation,wind_speed_10m,wind_direction_10m,visibility`;
// The marine model's nearest sea cell, just off Bandra.
const MARINE = 'https://marine-api.open-meteo.com/v1/marine?latitude=19.03&longitude=72.80&timezone=UTC&current=sea_level_height_msl,wave_height&hourly=sea_level_height_msl&forecast_days=2';

const get = (url) => fetch(url, { next: { revalidate: 900 } })
  .then((r) => (r.ok ? r.json() : null))
  .catch(() => null);

export async function GET() {
  const [w, m] = await Promise.all([get(FORECAST), get(MARINE)]);
  const c = w?.current;
  if (!c) return Response.json({ ok: false });

  // Rising or falling: the sea level an hour after the current reading.
  let tide = m?.current?.sea_level_height_msl ?? null, tideTrend = null;
  const hours = m?.hourly?.time, levels = m?.hourly?.sea_level_height_msl;
  if (tide !== null && hours && levels) {
    const next = Date.parse(`${m.current.time}Z`) + 3.6e6;
    const i = hours.findIndex((t) => Date.parse(`${t}Z`) >= next);
    if (i >= 0 && levels[i] !== null) tideTrend = levels[i] > tide ? 'rising' : 'falling';
  }

  return Response.json({
    ok: true,
    at: `${c.time}Z`,
    temp: c.temperature_2m,
    code: c.weather_code,
    cloud: c.cloud_cover,
    rain: c.precipitation,
    wind: c.wind_speed_10m,
    windDir: c.wind_direction_10m,
    vis: c.visibility,
    tide,
    tideTrend,
    waves: m?.current?.wave_height ?? null,
  });
}
