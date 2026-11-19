'use client';

// A measured number that rolls into place when it scrolls into view, like an
// odometer settling (React Bits CountUp, roll mode). Only the numeric part rolls:
// "~600", "2×", "1,386", "62.4%". Years and ratios such as "39/39" stay still.

import CountUp from '@/components/CountUp';

export default function Readout({ value, className = '' }) {
  const text = String(value);
  const m = text.match(/^([^\d]*)([\d,]+(?:\.\d+)?)(.*)$/);
  if (!m || /^(19|20)\d\d$/.test(m[2]) || /\d/.test(m[3])) return <span className={className}>{text}</span>;
  const n = parseFloat(m[2].replace(/,/g, ''));
  return (
    <CountUp
      className={className}
      to={n}
      prefix={m[1]}
      suffix={m[3]}
      separator={m[2].includes(',') ? ',' : ''}
      mode="roll"
      duration={1.6}
    />
  );
}
