// Mumbai's weather and tide from /api/mumbai, fetched once per visit and
// shared by the scene and the line under the hero.

let pending;
/** The reply of /api/mumbai, or null if it failed. */
export function mumbaiNow() {
  pending ??= fetch('/api/mumbai')
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => (d?.ok ? d : null))
    .catch(() => null);
  return pending;
}

// WMO weather codes, as Open-Meteo gives them, in words.
function sky(code) {
  if (code === 0) return 'and clear';
  if (code === 1) return 'and mostly clear';
  if (code === 2) return 'and partly cloudy';
  if (code === 3) return 'and overcast';
  if (code === 45 || code === 48) return 'and hazy';
  if (code >= 51 && code <= 57) return 'and drizzling';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'and raining';
  if (code >= 95) return 'with a thunderstorm';
  return '';
}

/** "It's 21:40 in Mumbai, 26 °C and clear, and the tide is coming in." */
export function describe(clock, d) {
  if (!d) return `It’s ${clock} in Mumbai.`;
  const parts = [`It’s ${clock} in Mumbai`];
  if (Number.isFinite(d.temp)) parts.push(`${Math.round(d.temp)} °C ${sky(d.code)}`.trim());
  const tide = d.tideTrend === 'rising' ? 'the tide is coming in' : d.tideTrend === 'falling' ? 'the tide is going out' : '';
  return tide ? `${parts.join(', ')}, and ${tide}.` : `${parts.join(', ')}.`;
}
