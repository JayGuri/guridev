'use client';

// The line under the hero that says the view is live: Mumbai's time, the
// weather and which way the tide is going. The clock ticks; the weather comes
// from /api/mumbai once per visit.

import { useEffect, useState } from 'react';
import { mumbaiClock } from '@/lib/mumbai';
import { mumbaiNow, describe } from './live';

const LONGEST = 'It’s 00:00 in Mumbai, 30 °C with a thunderstorm, and the tide is coming in.';

export default function LiveLine() {
  const [text, setText] = useState('');

  useEffect(() => {
    let data = null, alive = true;
    const draw = () => alive && setText(describe(mumbaiClock(), data));
    draw();
    mumbaiNow().then((d) => { data = d; draw(); });
    const iv = setInterval(draw, 20000);
    return () => { alive = false; clearInterval(iv); };
  }, []);

  // The line at its longest sits invisibly under the real one, so the weather
  // arriving never pushes the name and the buttons above it.
  return (
    <p className="hero-live">
      <span className="hero-live__size" aria-hidden="true">{LONGEST} Click the mountain, the bridge, the boats or the satellite.</span>
      <span>
        <span className="hero-live__now">{text}</span>{' '}
        <span className="hero-live__wait" aria-hidden="true">Stringing the Sea Link, cable by cable.</span>
        <span className="hero-live__hint"><span className="hero-live__click">Click</span><span className="hero-live__tap">Tap</span> the mountain, the bridge, the boats or the satellite.</span>
      </span>
    </p>
  );
}
